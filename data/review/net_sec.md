# Swarm 5 adversarial review: net.json and sec.json

Date: 2026-12-03. Scope: `data/qbank/net.json` (50) and `data/qbank/sec.json` (50). No other domain files were touched. The generator scripts in `gen/` are stale and were not used or changed.

## Result

- Checked: 100 of 100 questions.
- Changed: 6 (3 net, 3 sec). Replaced: 0. No `correct_index` values changed, so the index split stays at 13/13/12/12 in both files.
- By category: wrong key 1, ambiguous 2, misleading explanation 3, bad code 0, length bias 0. (The net-b1-016 fix also lowered net's unique-longest count from 15 to 14.)
- Verifier: `python3 verify_qbank.py data/qbank/net.json data/qbank/sec.json --per-domain 50` printed PASS.

## Changes

| id | problem | category | fix |
|---|---|---|---|
| net-b1-005 | The explanation said `s > a` is true "exactly when no wrap occurred". That is false when b = 0, because then s == a. | misleading explanation | Reworded to "can only be true when no wrap occurred". The key and options are unchanged. |
| net-b1-016 | The distractor "Channels 1, 5 and 9" is arguably correct. With 20 MHz OFDM channels, centres 20 MHz apart are adjacent rather than overlapping, and 1/5/9/13 is a recognised plan in some regulatory regions. The explanation's "needs 25 MHz of separation" figure is the legacy 802.11b DSSS rule. | ambiguous | Replaced that distractor with "Channels 6, 9 and 11", which overlap clearly (15 and 10 MHz gaps). Rewrote the explanation: only 1, 6 and 11 are 25 MHz apart within channels 1 to 11. The key is unchanged. The new distractor ties the key's length, so the key is no longer the unique longest option. |
| net-b1-023 | The stem quoted only the legacy error "RTNETLINK answers: Network is unreachable". Current iproute2 and kernels print "Error: Nexthop has invalid gateway." because of the kernel's extended-ack message, so learners on modern hosts see different text. | ambiguous (stem accuracy) | The stem now gives the current message and the legacy one. Options, key and explanation are unchanged. |
| sec-b1-010 | Current practice: the key recommended "scrypt, bcrypt or PBKDF2" and left out Argon2id, which is the current first-choice password hash. | misleading explanation (outdated guidance) | Key text now reads "a salted, deliberately slow hash such as Argon2id, scrypt or bcrypt". The explanation names Argon2id as first choice and PBKDF2 with a high iteration count as acceptable where FIPS validation is required. Index unchanged. |
| sec-b1-036 | The marked option and one distractor called the flaw "Reflected XSS". The snippet reads `location.search` in client script and writes it to `innerHTML`, which is DOM-based XSS, so the key contained a false statement at senior level. | wrong key (mislabelled vulnerability class) | Options 1 and 3 now say "DOM-based XSS", which is the same length, so the length profile is unchanged. The explanation now names the source and sink and notes that the server never reflects the value. Index unchanged. |
| sec-b1-037 | The explanation called this `esc()` a core XSS defence "when text is placed into HTML". The function does not encode quotes, so it is unsafe for attribute values. | misleading explanation | Narrowed the claim to HTML element content and added that attribute values also need quote characters encoded. Key unchanged. |

## Verification performed on every question

- **Keys:** each key was checked by hand against current practice: TLS 1.2 floor with TLS 1.3 preferred, NIST-style password policy, Argon2id/bcrypt/scrypt/PBKDF2, FIDO2 for phishing resistance, broken access control / IDOR, the OWASP SSRF layers, the 802.3 100 m copper limit, OM3 10G-SR at about 300 m, and single-mode reach.
- **Subnetting and routing:** recomputed with Python `ipaddress`. This covered net-b1-019/020/021/022 (VLSM, including the overlap checks on the distractors), 023 (on-link test), 025 (`collapse_addresses`, plus misaligned-prefix rejection), 026, 030, and the longest-prefix matches for 034/035/036. All keys matched.
- **Arithmetic:** recomputed net-b1-012 (MTU), 014 (power budget, 44.57 km to 44), 040 (cwnd trace), 041 (Reno RTO), 043 (6.55 Mb/s cap and 10 MB BDP) and sec-b1-048 (ALE 10,000).
- **Code:** every Python, C and JavaScript snippet was executed and its output compared with the key: net-b1-003, 004, 005, 010, 014, 020, 024, 028, 034, 040, 043, 048 and sec-b1-008, 009, 010, 011, 022, 023, 033, 037, 045. All matched; net-b1-048 raises the expected ValueError. A SQLite check confirmed that `ORDER BY ?` binds a constant and does not sort, as sec-b1-035 claims. Python `ssl` accepts the override order used in sec-b1-017.
  - Not executed: the bash snippets (`ip`, `iptables`, `useradd`, `dd`, `curl`). They change system state or need the network, so they were syntax-checked with `bash -n` only.
  - Network clients: net-b1-042 and sec-b1-017 were run without calling their network functions. Neither question depends on output.
  - Browser code: sec-b1-036 needs a browser DOM, and no answer depends on its output.
- **Defensive content:** the only payload anywhere is the textbook `' OR '1'='1` in sec-b1-033. No working exploits.
- **Length bias after the fixes** (unique-longest / unique-shortest correct option): net 14 / 0, sec 5 / 13. Both are within the limit of 15 of 50.

## Observed but left unchanged (not correctness defects)

- net-b1-043: the stem already says "because window scaling is disabled", which hints at the answer. The key is still correct; this is a style issue.
- net-b1-044: the explanation's closing clause ("far from useless despite being unreliable") does not refer to any option. Harmless.
- net-b1-023: the sandbox has no iproute2, so the modern error string could not be reproduced live. It comes from the kernel's `fib_check_nh_v4_gw` extended-ack message.

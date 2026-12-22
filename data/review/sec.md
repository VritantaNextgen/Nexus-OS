# Adversarial review: sec (batches 2 to 5, plus a batch 1 spot-check)

Date: 2026-12-06. Brief: `docs/QBANK_REVIEW.md`. Scope:
- Every question in `data/qbank/sec-b2.json` to `sec-b5.json` (200).
- A spot-check of 10 questions in `data/qbank/sec.json`: sec-b1-003, 012, 017, 020, 026, 029, 038, 041, 046 and 050.

Only `data/qbank/sec*.json` and this log were edited. No `correct_index` was moved, so the index split per file is unchanged (13/13/12/12) and no rebalancing was needed.

## Method

- **Blind solve.** I solved every question before looking at its key. I disagreed with no key. I hesitated on the questions listed below, and each of them was fixed.
- **Code.** All 50 `run` records in batches 2 to 5 pass `tools/verify_runs.py` (50/50 code_trace questions carry one). The snippets without a run record are scenario_debug questions, and their claimed behaviour was checked by reading them: iptables ordering and IPv4/IPv6 scope, Flask debug, pickle, the CBC/GCM nonce and MAC claims, umask and chmod.
- **Facts.** These were checked against how things stand in December 2026:
  - TLS 1.3 0-RTT replay behaviour (RFC 8446 section 8, plus HTTP 425 Too Early).
  - ML-KEM hybrid key exchange for TLS 1.3 (X25519MLKEM768, published as an RFC in August 2026).
  - The public certificate lifetime schedule: 200 days from March 2026, falling to 47 days by 2029.
  - The decline of OCSP and must-staple at public CAs.
  - Third-party cookie blocking and partitioning in browsers.
  - Cloud delete-on-termination defaults.
- **Giveaways.** I checked for keys that are the unique longest option, for stems that echo the key, and for absolute words used only in distractors.

## Changes

| id | problem found | fix |
|---|---|---|
| sec-b2-002 | The key was the unique longest option (by 1 character). The explanation dismissed tampering and DoS but never addressed the repudiation distractor. | Trimmed the key to "as internal secrets reach the caller". The explanation now also rules out repudiation. |
| sec-b2-014 | Currency: the explanation implied that every CA runs OCSP. Several public CAs have since dropped OCSP in favour of CRLs and short-lived certificates. | Added that stapling needs a CA that still runs a responder. The key is unchanged. |
| sec-b2-019 | Flagged by the author. The key ("Accept early data for idempotent requests") did not say *only*, so it read as non-exclusive next to "for writes as well". The explanation did not deal with the argument that servers do anti-replay themselves. | The key now says "only for idempotent requests", and the parallel distractor says "only for POST requests". The explanation now says that server anti-replay (single-use tickets, ClientHello recording) reduces replay but cannot rule it out, especially across several servers, so the application-level restriction (or 425 Too Early) is still required. Anti-replay belongs in the explanation, not the option: putting it in the option would make the key longer and more qualified, and the restriction is the correct design either way. |
| sec-b2-035 | The key was the unique longest option (by 1 character). | Changed "as a name or IP" to "as name or IP". |
| sec-b2-042 | The key was the unique longest option (by 1 character). | Changed "between the hosts" to "between hosts". |
| sec-b2-043 | Flagged by the author. The claim "terminating usually destroys its ephemeral disks" was imprecise: instance-store disks are always lost, and what matters is that boot volumes are often deleted by default through a per-volume delete-on-termination setting. The explanation also implied that a deny-all security group cuts existing connections, but security groups leave already-tracked connections alive. | Rewrote the explanation to cover memory, instance-store disks and the delete-on-termination default for boot volumes. It now adds a network ACL where tracked connections must also be cut. The key is unchanged. |
| sec-b3-008 | The explanation overstated MD5's weakness. It implied that an attacker can forge a match for any given firmware file, which would need a second preimage, and that is still impractical. | The explanation now says the collision threat applies to whoever can influence the published file (a build step or supplier ships a benign twin), and that second preimages remain impractical. The key is unchanged. |
| sec-b3-018 | The stem echoed the key: the stem asked "at what cost?" and only the key mentioned a cost. The key was also the unique longest option. | Removed "and at what cost" from the stem and shortened the key to "Re-encrypt from the balancer to each backend, ideally with mutual TLS between tiers". The cost (certificate management) moved into the explanation. |
| sec-b3-038 | Flagged by the author. The key said "Any website can read logged-in users' API responses", but browsers that block or partition third-party cookies by default would not send the cookie. That made the key overstated, and distractor 0 ("browsers do not attach cookies to cross-origin calls") partly true in some browsers. | The key now reads "Any origin can send credentialed calls and read the replies; allow listed origins only". Distractor 0 is now the clear misconception "SameSite stops the cookie being sent on any cross-origin API call". The explanation covers third-party cookie blocking (it narrows exposure, but the server cannot rely on it) and same-site sibling subdomains, which always carry the cookie. |
| sec-b4-002 | Flagged by the author. The independence assumption was stated, but there was a hidden second assumption: that every phish reaching an inbox yields a stolen password. Without it, 0.5% is not derivable. | The stem now states both assumptions. The explanation notes that real figures move both ways: many phishes capture nothing, while real-time MFA relay correlates the two failures. |
| sec-b4-008 | The explanation did not account for the "about 2,000 years" distractor. | Added that 2,000 years corresponds to 10^6 keys per second. |
| sec-b4-018 | Flagged by the author. The answer rested on opinion and the constraints were vague. "Pin the public keys of its own issuing CAs" is wrong for a bank that uses a public CA, and the stem did not say whether the leaf key changes at renewal. Without that, leaf-key pinning, or choosing not to pin at all, could be argued. | The stem now states that the team has decided to pin against mis-issuance, that the leaf is renewed every few months with a fresh key pair, and that renewal must never lock out users who have not updated. The key is now "Pin the issuing CA's public key plus a backup key from a second CA, updated ahead of time". The explanation says why not pinning fails the stated requirement, while noting that many teams choose that and rely on CT. |
| sec-b4-042 | The key was clearly the unique longest option (+9 characters) and the only one with a "such as" qualifier. | Shortened it to "Behavioural patterns in the group's techniques, like its lateral movement" (+3). |
| sec-b5-002 | Ambiguous. Ransomware encryption alters files, so an expert could defend "Integrity and availability" as well as the key. The old explanation's dismissal of integrity was shaky. | The stem now asks which properties the double extortion *primarily targets*. Distractor 2 became "Integrity alone, as files were altered", which is clearly wrong because of the leak. The explanation acknowledges the technical change to the files. |
| sec-b5-012 | Flagged by the author. All the facts hold as of December 2026: ML-KEM is standardised, hybrid ECDHE plus ML-KEM was published for TLS 1.3 in 2026, and major browsers and libraries ship X25519MLKEM768. However, the explanation's reason for rejecting larger RSA keys was imprecise: in TLS 1.3 the certificate key only authenticates and never protects recorded traffic. | The explanation now names X25519MLKEM768 and its status, and says the certificate key only authenticates. It also says AES-256 is adequate against quantum search. The key is unchanged. |
| sec-b5-015 | Factual error. The stem said "certificate lifetimes are being cut to about 90 days". The public maximum has actually been 200 days since March 2026 and falls to 47 days by 2029. | The stem now says the organisation is moving to 90-day lifetimes as CAs shorten validity, so the arithmetic is unchanged. The explanation states the real schedule. |
| sec-b5-017 | Outdated advice. The key recommended OCSP must-staple, which has seen little support and has been dropped by CAs that retired OCSP. | The key is now "...; use short-lived certificates". The explanation mentions browser-pushed revocation lists and the decline of must-staple, and also rules out the "a year to propagate" distractor. |
| sec-b1-026 | Neutrality (spot-check). The stem asked what "current NIST guidance" says, which made the question about a named national body. | The stem now asks for "current, evidence-based password guidance". The explanation now also rules out the 12-character-cap distractor. The key is unchanged. |

Spot-check result for `sec.json`: 10 checked, 1 changed (sec-b1-026). The other 9 were correct, unambiguous and free of giveaways.

## Length bias after the fixes

The cap from `docs/QBANK_BRIEF.md` is under 30%, which means at most 14 of 50 per file.

| file | key is unique longest | key is unique shortest |
|---|---|---|
| sec.json | 5 | 13 |
| sec-b2.json | 9 (was 12) | 4 |
| sec-b3.json | 7 (was 8) | 1 |
| sec-b4.json | 10 | 9 |
| sec-b5.json | 7 | 6 |

Every remaining unique-longest key beats the next option by 1 to 7 characters. The exception is sec-b5-047, a SQL output listing three rows, where length follows from the answer and not from extra qualification.

## Observed but left unchanged

- **sec-b2-017, sec-b3-031:** each has one weak distractor ("downgrade to TLS 1.0"; "blocks SQLi provided TLS is disabled"). They are plausible novice beliefs, not jokes.
- **sec-b2-039 and sec-b4-050:** both ask about incident-response lifecycle phases, but from different angles (the phase after containment, and preparation activities). They are not near-duplicates.
- **sec.json:** 6 code_trace questions have no `run` record. This is batch 1 and outside the full-review scope here, and the gate passes.

## Gates (final)

    python3 tools/verify_qbank.py data/qbank/sec.json data/qbank/sec-b*.json --per-domain 250
      sec   n=250 bloom={'recall': 50, 'application': 75, 'architecture': 50, 'debugging': 75} idx={0: 65, 1: 65, 2: 60, 3: 60} code=82
      PASS
    python3 tools/verify_runs.py data/qbank/sec.json data/qbank/sec-b*.json
      ran 50 programs; 50/56 code_trace questions are checked by running
      PASS
    python3 tools/verify_runs.py data/qbank/sec-b*.json --min-share 0.8
      ran 50 programs; 50/50 code_trace questions are checked by running
      PASS

## Totals

- Questions reviewed: 210 (200 new + 10 spot-checked)
- Wrong keys fixed: 0
- Ambiguous questions fixed: 5 (sec-b2-019, sec-b3-038, sec-b4-002, sec-b4-018, sec-b5-002)
- Factual errors fixed: 6 (sec-b2-014, sec-b2-043, sec-b3-008, sec-b5-012, sec-b5-015, sec-b5-017)
- Giveaways removed: 5 (sec-b2-002, sec-b2-035, sec-b2-042, sec-b3-018, sec-b4-042)
- Explanation gaps closed (no other defect): 1 (sec-b4-008)
- Neutrality fixes: 1 (sec-b1-026)
- Rewrites: 0
- Unchanged: 192

# Beginner test: Cybersecurity & Governance (sec.*)

Method: each skill read as a beginner who has only the skill's `t`, `aha`, `mis` and every lesson caption (`x`) in order, from `site/lessons/sec.js` and `data/curriculum_graph.json`. Captions are the only prose; the interactive visuals were not seen. Prerequisites from other domains (`net.transport`, `net.app`, `db.sql`, `os.fs_admin`) were assumed known at a basic level and their lessons were not read. Prerequisite edges were checked against the `pre` lists in `data/curriculum_graph.json`.

## Scores

| Skill | Title | Clarity (1-5) |
|---|---|---|
| sec.principles | CIA triad & threat modelling | 3 |
| sec.crypto | Symmetric & public-key cryptography, hashing | 2 |
| sec.pki | PKI, certificates & TLS | 2 |
| sec.access | Authentication & access control | 4 |
| sec.network | Firewalls, IDS & network attacks | 3 |
| sec.appsec | OWASP & web application attacks | 3 |
| sec.forensics | Incident response & digital forensics | 3 |
| sec.governance | Governance, risk & compliance | 2 |

Five weakest: sec.crypto (2), sec.pki (2), sec.governance (2), sec.network (3), sec.forensics (3). sec.principles and sec.appsec are tied at 3 and sit just behind.

---

## sec.principles: CIA triad & threat modelling (3/5)

- Terms used without definition: asset (partly defined by example), trust boundary, threat modelling, spoofed, tampering, leak, flood, control.
- First lost: "Threat modelling follows each arrow, especially where it crosses the trust boundary between the internet and your servers." "Trust boundary" is never defined, and the reader cannot tell what makes a crossing special.
- Caption 4: "A spoofed login exposes and alters data, tampering breaks integrity, a leak breaks confidentiality and a flood breaks availability." The CIA triad has no leg for authenticity, so a spoofed login is put on a stool that has no matching leg. The lesson does not say so, and the metaphor breaks for the threat it uses first.
- Caption 5: "an attacker can still flip bits they cannot read" uses "bits" and integrity without a definition of integrity in the same sentence.
- Missing: a one-line definition of each threat (spoofing, tampering, disclosure, denial of service); a sentence that names authenticity and says it is not one of the three legs; a real example for each leg; a worked threat model of the three assets from caption 1.
- Questions nothing answers:
  1. Where does authenticity fit if it is not one of the three legs?
  2. Is a DDoS only an availability threat, or can it hide another attack?
  3. How do I list the assets of a system I did not build?

## sec.crypto: Symmetric & public-key cryptography, hashing (2/5)

- Terms used without definition: K (a symbol), AES, Bob and Eve (Bob first appears in caption 1 with no introduction; Eve in caption 3), symmetric cipher, block cipher, SHA-256 (named, "256 bits" only), CBC, GCM, chained mode, g, p, "mod p", 2048-bit, elliptic curve, the Diffie-style key exchange (never named).
- First lost: "Symmetric ciphers such as AES use the same key K to lock and unlock." AES and the symbol K are not defined, and the next sentence introduces "Bob" with no setup.
- Biggest break, caption 3: "Each side keeps a private number and sends only g raised to it, mod p. Both reach the same K; Eve sees every message but cannot work back at real sizes (2048-bit numbers or elliptic curves; tiny ones here)." "g", "p", and "mod" are undefined, so a beginner cannot follow the arithmetic. "Tiny ones here" refers to numbers the learner sees only in the simulation, not in the prose.
- Caption 5 says a mode makes "repeated blocks come out different and the picture turns to noise", but "the picture" is never identified, so the point about repeated blocks (and why ECB is a bad mode) is not visible.
- The skill's `aha` and mis list hashing, but the lesson never teaches digital signatures, even though `sec.pki` needs them (see sec.pki below).
- Missing: definitions of key, cipher and hash in one line each; a toy key-exchange with small numbers written out in the text; a sentence on what "mod" means; a plain account of what a digital signature does; the picture example written out in one line for the mode point.
- Questions nothing answers:
  1. How does a digital signature work, and how is it different from encrypting with a private key?
  2. What does "mod" mean, and why can an attacker not reverse the calculation to find a private number?
  3. Who holds K in a symmetric system, and how does Bob get it without anyone else seeing it?

## sec.pki: PKI, certificates & TLS (2/5)

- Terms used without definition: digital signature (caption 1), root CA, trust store, chain, session key, seal (used as a term, never tied to a signature), private key (defined in `sec.crypto` caption 2 by analogy).
- First lost: "It verifies each seal with the public key one link up, follows the chain to a root in its store". The lesson never explains how a signature is checked. The only public-key mechanism the learner was taught (`sec.crypto` caption 2) runs the other way: anyone locks with the public key and only the private key opens. A signature is the reverse, and the lesson does not say so.
- Caption 2: "The root seals itself, so it is trusted only because a copy ships in your browser or operating system trust store." The word "trust" is used for two different ideas (a root being trusted, and a seal being trusted) without a distinction.
- Caption 4: "TLS protects the trip only" is clear, but TLS is never expanded anywhere in this lesson.
- Missing: an explanation of signing (the private key makes the signature, the public key checks it) with a numeric or drawn example; a worked three-link chain; what the browser shows on failure; a real use (the warning page a user sees and whether to click through).
- Questions nothing answers:
  1. Who signs the root certificate, and why does a browser trust that signer?
  2. When a browser shows a certificate warning, what should a user do, and is clicking through ever safe?
  3. Why does the browser check the name and the dates separately from the signatures?

## sec.access: Authentication & access control (4/5)

- Terms used without definition: MFA (named in the misconception, never used in the captions), session token (partly defined), phished / phishing, "moving the phone number" (SIM swap, not named), blast radius (metaphor), master key (metaphor), least privilege (title, meaning given in the caption).
- First lost: "Accounts get phished; one-time codes can be phished too, and text-message codes can be stolen by moving the phone number." Phishing is not defined, and "moving the phone number" describes a SIM-swap attack without naming it, so a beginner cannot tell how a text code is stolen.
- Caption 4 uses "blast radius" with no definition. The metaphor is clear only once the reader has the idea of damage spreading.
- Strong points: the office-and-badge model in the hook and captions 1 to 3 is easy to follow.
- Missing: definitions of phishing, MFA and SIM swap; one example of a role-to-door table written out in text; a sentence on how time-limited admin rights are granted in a real system; a real-world use (password managers, or an app-based code).
- Questions nothing answers:
  1. Is an app-based code really better than a text message, and by how much?
  2. What is a role in a real school or company, and who decides what it contains?
  3. How does an admin get rights for one task and then lose them automatically?

## sec.network: Firewalls, IDS & network attacks (3/5)

- Terms used without definition: packet-filter firewall, header, destination port, protocol, signature, "in line", "known bad range" (an IP range, not defined), "web server", the SQL injection pattern (a forward reference: `sec.appsec` comes later and is not listed as a prerequisite of this skill).
- First lost: "Here the broad 'allow port 443' rule has moved above the block on a known bad range. Same rules, new order: the bad host matches the allow first and reaches the web server." The learner never sees the rule list in the prose, so "the broad allow rule" and "the block" cannot be pictured. Port 443 is not explained as the standard web port.
- Caption 5: "Packet 6 was allowed because port 443 is open, but its contents carry a classic SQL injection pattern." SQL injection is first mentioned here, before `sec.appsec` explains it. The learner cannot tell what the "pattern" is.
- Caption 3: "Send all six packets and see which ones reach a server" asks the learner to act on a simulation the caption does not describe.
- The mis "Blocking one IP address stops a DDoS" is not answered anywhere in the captions, and "A firewall stops every attack" is answered only implicitly by caption 5.
- Missing: a text version of the rule table with rule numbers and the six packets; a one-line definition of port and protocol; a definition of signature; a definition of DDoS and what blocking one address does and does not achieve; a forward pointer that SQL injection is covered in the next lesson.
- Questions nothing answers:
  1. Why does the default deny sit at the bottom of the list, and what happens if someone moves it?
  2. Can a rule match a whole range of addresses, not just one?
  3. What is a DDoS, and how does an IDS spot one if the traffic looks normal?

## sec.appsec: OWASP & web application attacks (3/5)

- Terms used without definition: SQL (prerequisite `db.sql` is assumed), query slot, token, parser, parameterised query, bound, the `?` placeholder (never shown), escape, encode, cross-site scripting (expanded, but "scripting" is not explained), HTML.
- First lost: "The database first splits the query text into tokens: keywords, names and operators are code; quoted values are data." "Tokens" and "parser" are not defined, and the query text itself is never shown, so "keywords" and "quoted values" cannot be matched to anything the learner sees.
- Caption 1: "The app looks up a user with a fixed query and one slot" has no query, so the "slot" has no shape.
- Caption 3: "Type ' OR '1'='1. Bound as a parameter it is just an odd name" tells the learner what the attack string does when bound, but not what it does when glued into the query, which is the point of the whole lesson.
- Strong points: the hook (a fill-in-the-blank order form) and the core claim, "the server must keep the two channels apart", are clear.
- Missing: one line of SQL with the attack text glued in, then the same line parameterised; a one-line definition of injection; a definition of encode and of XSS with a one-line example; a real breach as an example.
- Questions nothing answers:
  1. What exactly does the attacker's text do when it is glued into the query?
  2. Do frameworks and ORMs do this for me, or do I have to write the parameterised form myself?
  3. Is encoding "<" enough for every place user text appears, such as a URL or a JSON field?

## sec.forensics: Incident response & digital forensics (3/5)

- Terms used without definition: write blocker, sector, memory capture, image (used as a verb and a noun), hash and fingerprint, custody record, timeline, central log server, file times, re-hash.
- First lost: "Hash the original and the image: identical fingerprints prove the copy is exact." "Hash" is used as a verb and never defined, and "fingerprint" is an analogy from `sec.crypto`. That skill is not a prerequisite of this skill (the prerequisites are `sec.network` and `os.fs_admin`), so a learner who follows the prerequisite chain has never met hashing in this context.
- Caption 2: "A write blocker lets the imaging tool read the disk but never write to it." The write blocker is named before its role in the process is explained.
- Strong points: the crime-scene hook and the chain-of-custody caption (5) are clear.
- Missing: a definition of hash and an explanation that two different files should never give the same hash; a worked example (hash a small file and compare); a definition of sector; a sentence on why memory is captured first (already in caption 1 but without the reason); a real case.
- Questions nothing answers:
  1. How do I compute a hash of my own file, and what does a change of one byte look like?
  2. If I only read the disk, why does the write blocker matter?
  3. If an attacker can wipe logs on a machine, what does a central log server protect against exactly?

## sec.governance: Governance, risk & compliance (2/5)

- Terms used without definition: likelihood and impact (no scale meanings), risk appetite ("appetite line", never defined), residual risk, treatment, control, compliance, "colours band the scores" (no band thresholds apart from 10).
- First lost: "Place each risk on a 5 by 5 grid. The score is likelihood times impact, from 1 to 25". Nothing says what likelihood 3 or impact 4 means, so a score of 10 has no meaning in the prose. The next sentence adds "the appetite line" without defining it.
- Caption 2: "Anything scoring 10 or more is above the appetite line and must be treated." Why 10 is the cut-off is not explained, and the learner cannot tell whether that number is a company's policy or a standard.
- Caption 4: "every pin moves down and left" assumes the learner knows which way the grid's axes point. The grid is never described in text.
- Caption 5: "A compliance checklist proves that agreed controls exist." "Compliance" and "control" are used without a definition in this skill.
- Strong point: the four treatments (reduce, transfer, accept, avoid) are well defined in caption 3.
- Missing: meanings for the 1 to 5 likelihood and impact scales (for example, "likelihood 1 = once in ten years"); one risk scored from start to finish in text; definitions of appetite, residual risk, control and compliance; the reason "accept" needs a review date.
- Questions nothing answers:
  1. Who decides the appetite line for a company, and can it change?
  2. How do I score a risk I cannot measure, such as reputation damage?
  3. Is compliance worth its cost if it does not make the system safer?

---

## Most common problem

Across the 16 skills the most common problem is undefined jargon and acronyms in the captions, usually in the first or second caption of a skill and often in the first sentence the learner reads. Examples: SYN, cwnd, bus, refractive index, SIM swap (unnamed), phishing, appetite line, mod p. The second most common problem is a concept that a later caption depends on but no caption in the skill teaches, such as ARP in net.addressing, SQL injection in sec.network, hashing in sec.forensics, and digital signatures in sec.pki. Most skills also give no worked example in the prose, so the learner has no number, binary grid or query to follow.

## Cross-skill issues found during the read

- `net.layers` caption 2 defines TTL as a "hop limit", while `net.routing` caption 1 defines it as a "time to live". Two explanations of one field.
- `sec.forensics` depends on hashing, which `sec.crypto` teaches, but `sec.crypto` is not in its prerequisite chain (`sec.network`, `os.fs_admin`). The prerequisite edges do not cover the concept.
- `sec.pki` needs digital signatures, which `sec.crypto` never teaches, so the signature step rests on a missing skill.
- `sec.network` uses SQL injection before `sec.appsec` teaches it, with no forward pointer.

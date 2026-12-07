# Guide review: data/guides/sec.json (cybersecurity)

Reviewer: a motivated beginner working through the guide in order, topic by topic. For each topic I read body, analogy, example, mistakes, terms, check and summary. I worked every example by hand, including the arithmetic and the expected output. SHA-256 and HMAC digests were not recomputed, so for those I checked only that the output shape and the round-trip logic are consistent.

Scope: 8 skills, 153 topics. Topics with no listed issue were read in full and did not block me, so they are omitted.

## Summary table

| Skill key | Topics | Clarity (1-5) | Biggest improvement |
|---|---|---|---|
| sec.principles | 13 | 4 | Fix the risk formula in the `security-vocabulary` check, and define public and private keys before `accountability` uses them. |
| sec.crypto | 23 | 3 | Correct the "age of the universe" claim in `key-size-brute-force`, and label every toy cipher as toy, as `hybrid-encryption` does. |
| sec.pki | 15 | 4 | Make the `forward-secrecy` example stop printing a false "cannot recover" line, and make the TLS negotiation text match its code. |
| sec.access | 23 | 4 | Make the `sso-and-saml` example use a signature (or explain why it does not), and fix the `directory-services-ldap-ad` "disable omar" line. |
| sec.network | 25 | 4 | Explain why `stateful-firewalls` stores the key reversed, and reword the `scanning-capture` mistake about closed and filtered ports. |
| sec.appsec | 21 | 4 | Make the `input-validation-uploads` example check content as well as extension, since it currently does the mistake the topic warns about. |
| sec.forensics | 10 | 4 | Check the order of volatility against RFC 3227, and make the `timelines-siem` example use normalised times with dates. |
| sec.governance | 23 | 4 | State the decision order used by the `risk-treatment` example (accept, then reduce, then transfer, then avoid), since the body does not give it. |

## Most serious factual or logic errors (fix first)

1. **crypto / key-size-brute-force**: body says "Even at a trillion trillion guesses per second, that is more than the age of the universe." This is false. 2^128 is about 3.4e38, so at 1e24 guesses per second the search takes about 3.4e14 seconds, roughly 10.8 million years. The universe is about 1.4e10 years old. The example uses 1e12 guesses per second and prints 1.08e19 years, so the body and the example disagree.
2. **principles / security-vocabulary (check.why)**: "risk is flaw times likelihood times impact." The body defines risk as likelihood times impact. The marked answer is right, but the explanation teaches a different formula.
3. **pki / forward-secrecy (example)**: the code prints "B: thief sees only (8, 19) and d = 2753 - cannot recover a or b". With p = 23, the `diffie-hellman` topic shows Eve recovers `a = 6` by trying every value. The printed claim is false for these numbers.
4. **access / directory-services-ldap-ad (example)**: the line labelled "disable omar ->" prints maya's DN. Nothing is disabled. The code only filters a list.
5. **access / sso-and-saml (example)**: body says the IdP "signs it with its private key" and the SP checks it "with the IdP's public key". The code uses one shared HMAC key (`IDP_KEY = b"shared-with-sp-at-setup"`). A shared key lets the SP forge assertions, which the `accountability` topic says a MAC cannot prevent.
6. **data-states-and-disk-encryption (body)**: "When the machine is off or locked, the disk is unreadable." A screen lock on most systems leaves the volume unlocked. Only power-off, hibernate, or a key clear removes the key from memory.
7. **future-crypto (body)**: "Two frontier ideas change what cryptography can promise." Three sections follow. The MPC example also uses fixed shares (`17`, `23`, and `s - 40`), while the body says "random shares".
8. **threat-modelling (body and example)**: the body says "ask S, T, I, D, E" (five letters, R is missing), while the example says "ask 6 STRIDE questions". The body names "a web server and the database" as a trust boundary, but the example marks `web server -> database` as "inside the boundary".
9. **tls-versions-cipher-suites (body and example)**: the body says "the server compares with its own policy and picks the first mutual entry". The code loops over the client's list, so it picks in client order.
10. **identifying-hashes-and-ciphers (terms)**: "salt prefix" is defined as "text in a stored hash like $2b$ that names the algorithm". `$2b$` names the algorithm and is not a salt.
11. **hash-properties (body)**: "A 128-bit hash like MD5 offers only 64 bits, which is why it was broken." This is overstated. MD5 was broken by specific cryptanalysis, which made collisions far cheaper than the 2^64 birthday bound.
12. **block-cipher-modes (body)**: "It is the default in modern TLS" about GCM. ChaCha20-Poly1305 is equally common in TLS 1.3, so "the default" is too strong.
13. **money-threats (body)**: "Fraud needs no malware at all, so technical controls alone fail." This is too absolute. Email authentication such as SPF, DKIM and DMARC (covered in `email-authentication`) is a technical control against spoofed payment emails.
14. **cryptographic-failures / other**: several topics do not match OWASP or NIST naming exactly. These are flagged where they occur below.

---

## sec.principles (13 topics)

- **cia-triad**
  - check options: "Authenticity of the card" is a fourth goal that the body says is not a leg of the triad. A tampered message also fails authenticity (origin), so the single marked answer "Integrity" is arguable. Reword the question to "which of the three goals".
  - example: the nested loop (`for word, goal in leg.items()`) and the substring match (`if word in e`) are not explained. A beginner can read the output but cannot predict it from the text.
- **security-vocabulary**
  - check.why: "risk is flaw times likelihood times impact". This contradicts the body and the code in the same topic (`risk(4, 5)` is likelihood times impact). Replace with "risk is likelihood times impact, and a flaw alone is not risk".
- **accountability**
  - body, first use: "A message signed with a private key can be checked by anyone using the matching public key." Public and private keys are not defined anywhere before this point in the guide.
  - mistakes[2]: "Letting administrators edit logs they are logged in." The sentence does not say what it means. Probably "logged in as".
  - example: `hmac.compare_digest` and `hmac.new` appear with no explanation, and the final `print` line is a statement, not computed output. Acceptable, but it reads as proof when it is not.
- **threat-actors**
  - table says hacktivist skill is "varies" and criminal group is "medium to high". The example encodes them as "medium". The example also gives the insider's motive as "grievance or error", and "error" is not a motive.
- **cybercrime**
  - terms defines "credential stuffing", but the body never names it; it describes the behaviour as "tried against other sites". The term is orphaned.
  - example relies on `setdefault` with tuple keys, which is not explained.
- **money-threats**
  - body: "Fraud needs no malware at all, so technical controls alone fail." Too absolute (see the errors list, item 13).
  - terms defines "double extortion", but the body describes it as "steal data first" without using the term.

## sec.crypto (23 topics)

- **symmetric-encryption-aes**
  - body: "roughly a thousand times slower". This is an unsourced magnitude, repeated word for word in `rsa-asymmetric`.
  - The example's `wrong-key` output is not explained. The body says "the same key undoes the lock" but never says what a wrong key produces.
  - "You also need a **mode** (covered soon)" uses "mode" before it is defined.
- **key-size-brute-force**
  - body: the age-of-the-universe claim (errors list, item 1). This is the most important fix in the crypto skill.
  - analogy: "a safe with twice as many dials". Doubling the dials does not double the combinations. Doubling the bit count does.
- **des-3des**
  - body says "32 gigabytes" while the example prints "GiB". Small unit mismatch; say GiB or GB consistently.
- **block-cipher-modes**
  - errors list, item 12 ("the default in modern TLS").
  - example: `blockfn` is SHA-256 truncated to 8 bytes. A truncated hash is not a permutation, so it cannot be decrypted, and so it is not a block cipher. The comment says "toy keyed scramble", which is correct but confusing next to the ECB/CBC lesson.
- **hash-functions**
  - body lists "Git commit IDs" as a real use of hashing, one paragraph after saying SHA-1 is broken. Git still uses SHA-1 by default. Either note this or drop the example.
- **hash-properties**
  - errors list, item 11 ("which is why it was broken").
- **identifying-hashes-and-ciphers**
  - terms: "salt prefix" (errors list, item 10).
  - body: "If you can decode it with no key, it was never encrypted." Overstated. Something can be encrypted and then encoded.
- **mac-and-hmac**
  - mistakes[2]: "Expecting a MAC to prove who to a third party." Garbled. It should say "prove who sent it".
- **authenticated-encryption-aead**
  - example: `ks = hashlib.sha256(key).digest() * 4` is a fixed keystream per key with no nonce. The body's step 1 says the sender supplies "a unique nonce", and `block-vs-stream` warns that a reused keystream is catastrophic. The example demonstrates the exact mistake it warns about. Add a nonce, or label the example as ignoring nonces.
- **diffie-hellman**
  - arithmetic is correct (A = 8, B = 19, K = 2, Eve finds a = 6). Clear.
  - terms: "generator" is defined as "the public base number g". The real definition (an element that generates the group) is missing. Accurate for this example, but a reader may later be surprised.
  - "forward secrecy" appears in the body before it is defined in the guide.
- **rsa-asymmetric**
  - step 4: "Find the private exponent `d` with `e*d mod phi = 1`." No method is given for finding `d` by hand. The code uses `pow(e, -1, phi)`, which is never explained in the body. A beginner cannot reproduce `d = 2753`.
  - "about a thousand times slower": same unsourced magnitude as in `symmetric-encryption-aes`.
- **elliptic-curve-cryptography**
  - body: "The sequence cycles after 19 points." The example prints `order = 19`. G through 18G are 18 non-identity points, and 19G is the point at infinity. The text does not say whether "19 points" includes the identity. A learner cannot tell whether the answer is 18 or 19.
  - terms: Curve25519 is described as "for key exchange and signatures". Curve25519 is the key-exchange curve; signatures use Ed25519 (as the body itself says).
- **hybrid-encryption**
  - mistakes[2]: "Wrapping the key without checking the recipient's public key is genuine." Garbled.
  - example: the session key `1234` works only because it is smaller than `n = 3233`. The body says "say, 256 bits" for the session key. The rule that the wrapped value must be less than `n` is never stated, so a reader cannot tell why a 256-bit key cannot be wrapped by this toy RSA.
- **digital-signatures**
  - mistakes[0]: "Saying signing is encrypting with the private key. The result differs." The example then computes `pow(digest(msg), d, n)`, which is the RSA private-key operation. The guide contradicts itself on the same screen.
  - example: `digest()` is reduced modulo `n = 3233`, a 12-bit value. The body never says this, and never warns that such a signature is trivially forgeable. The learner cannot tell why `% n` is there.
- **key-management**
  - example: `wrap()` is an XOR with a SHA-256 pad. It is not key wrapping in any real sense, and unlike `hybrid-encryption` it is not labelled a toy.
  - `rewrapped = {n: wrap(master_v2, wrap(master_v1, w)) ...}`: the second `wrap` unwraps because XOR is its own inverse. The guide never says that, and it uses the same name for wrap and unwrap. A learner cannot predict this line.
- **data-states-and-disk-encryption**
  - body: errors list, item 6 ("when the machine is off or locked").
  - example: `ks = hashlib.sha256(key).digest() * 3` repeats the fixed-keystream problem from `authenticated-encryption-aead`. Lower priority, but worth consistency.
- **steganography**
  - body: "contributes only 1 out of 256 shades" is vague. The point is that an LSB change is at most 1 level out of 256. Clear otherwise, and the example output is correct.
- **future-crypto**
  - body: "Two frontier ideas change what cryptography can promise." Three sections follow (errors list, item 7).
  - MPC example: the comment "each party publishes only a share total" is hard to follow. The share index and the party index are mixed, and the fixed constants make the "random" shares predictable.
  - last print line prints constants (`"aes-128 vs grover:", 128 // 2`), not a computed result. Correct, but it looks like a calculation.
- **cryptographic-failures**
  - example works, but the detection is substring-based. `"des" in low` also matches words such as "description". Fine for a demo; say it is crude.
- **never-roll-your-own-crypto**
  - example output `b's3cr3ts'` has an extra trailing `s`, caused by the 6-byte key repeating. The body does not explain it, so the output looks like a bug.

Clarity note: the crypto chapter is dense, and several examples print hex that a learner cannot verify. Label every toy primitive as toy in the same way, and remove the claims that are false.

## sec.pki (15 topics)

- **ca-chain-of-trust**
  - example: `make_key` uses `pow(e, -1, phi)` without explanation (same gap as `rsa-asymmetric`). The output "forged leaf: False" depends on a 1-in-2773 chance, so it is correct here but would be a coin toss with other numbers. Say that the check is deterministic only for these values.
- **certificate-warnings**
  - table lead-in: "Browsers run several independent checks, in this order of cause:". The table is a list of causes, not an order of checks, so "order" is unclear.
  - body: "a configuration problem on their side or an attack on yours". "Their" and "yours" are ambiguous. Name the bank and the user.
  - example keys ("expired", "unknown issuer") do not match the table names ("Expired or not yet valid"). Minor.
- **tls-handshake**
  - mistakes[1]: "Thinking TLS encrypts the hello messages in clear text." The sentence reads as the opposite of its meaning. It should say "Thinking TLS hides the hello messages".
- **tls-versions-cipher-suites**
  - body and code disagree on who chooses the suite (errors list, item 9).
- **forward-secrecy**
  - example: the printed claim "cannot recover a or b" is false for p = 23 (errors list, item 3). Change the numbers to a realistic group, or print "toy numbers: Eve can recover a".
- **https-hsts-mixed-content**: no blocking issues.
- **man-in-the-middle**
  - "Mallory runs one exchange with Alice and one with Bob." Mallory is never introduced. The cryptography chapter introduces Alice, Bob and Eve, not Mallory.
- **ssl-stripping-downgrade**
  - "Steps of a stripping attack, with the HSTS fix: request starts in HTTP; attacker intercepts; with HSTS cached the browser has already upgraded to HTTPS, so there is nothing to strip." This is hard to parse. Use a numbered list.
  - terms defines "downgrade sentinel", but the body only says "a special marker in its random value". The term is orphaned.
- **certificate-revocation**
  - body: "47-day maximums are being phased in". No date is given, so a learner could think this applies today. Give the phase-in timeline or say it is a multi-year target.
  - example: `import time` is unused. Harmless.
- **self-signed-and-private-ca**
  - example compares issuer names as strings (`issuer in store`). This is a fine simplification, but it is not labelled as one.
- **pinning-and-transparency**
  - example: `log = {"shop.example": 1, ...}` is a dict with meaningless values, and the check is not a real CT log lookup. Say so.
- **mutual-tls**
  - body says revoked certificates are refused, but the example checks only issuer and expiry. Minor mismatch.
- **pgp-smime-web-of-trust**
  - example: `signed_by = {"alice": {"bob", "carol"}, ...}` means "alice signed the keys of bob and carol". The direction is never stated. The body says "Others who trust you can trust that key too", which points the other way. Add one sentence on the direction.
  - intro to the example: "The example computes trust in a small web." Too vague to predict what the output means.

## sec.access (23 topics)

- **authentication-factors-mfa**
  - example: `totp()` uses dynamic truncation (`mac[-1] & 0x0F`, `& 0x7FFFFFFF`, `% 10 ** digits`). None of it is explained. The outputs match the RFC 6238/4226 test vectors, but the text never says so, so the learner cannot tell whether the numbers are right.
  - table lead-in "strongest last" is loose. Push approval is listed after app codes, but its strength is not compared with them.
- **passwords-and-credential-stuffing**
  - body: "four random words ... give about 51 bits". The example prints `51.7`. Minor rounding mismatch.
- **password-hashing**
  - example: the last print line, "hash calls per guess: fast = 1, slow = 200000", is a hard-coded string, not a measurement. Label it.
- **rainbow-tables**
  - body: "can invert common hashes of short passwords in seconds". Building the table takes far longer than a lookup. Say "a lookup takes seconds once the table exists".
- **phishing-and-identity-theft**
  - example: the "look-alike domain" test is `"1" in ...`, which flags any domain with a digit, such as "web3". The learner may think this is a real rule.
  - "Technical defences: email authentication records" points forward to a chapter that is not named. Give the topic name.
- **cyber-hygiene**
  - three different priority orders: body "Order of value for most people: password manager plus MFA, updates, backups." The example prints "fix first: MFA on email". The summary says "Protect email first." A learner cannot tell which is the rule.
- **oauth-openid-connect**
  - example prints a fixed flow as text. The sentence "The example prints a flow and checks scopes" is accurate, but a learner may believe the flow is computed. Add "this is a script of the steps, not a live flow".
- **sso-and-saml**
  - errors list, item 5 (shared HMAC key where the body says a private-key signature).
- **kerberos**
  - example never computes a TGT or uses the password-derived key. `keys["maya"]` is defined and never used. The three numbered prints are strings, not steps. Say they are narrations.
- **directory-services-ldap-ad**
  - errors list, item 4.
  - body: "Disabling one account removes access everywhere." This is only true if every application authenticates through the directory. Add that condition.
- **service-accounts-api-keys**
  - body: "API keys are weaker than tokens" is stated as a general rule. The example's 180-day threshold is an example choice, not policy. Say so.
- **privileged-access-and-jit**
  - example grants access on any non-empty ticket string, while the body describes manager approval and an automatic check. The example does not model approval, so a learner may think a ticket string is verified.
  - terms defines "standing privilege", but the body never uses the term.

## sec.network (25 topics)

- **network-foundations**
  - check option 1: "Web traffic over HTTPS to any host the rule covers, whatever the contents" is wordy. The marked answer is arguable because "allow TCP port 443" with no destination matches any host. Simplify the option.
- **packet-filter-rules**
  - body: "covered in the next skill on web application attacks". The guide has no "next skill". Point to the `sec.appsec` chapter by name.
  - example: `decide()` returns `None` if nothing matches. The default rule is in the list, so this is fine, but a learner may not see why the last rule matters.
- **stateful-firewalls**
  - example: `table.add((dst, src))` on the way out, and `(src, dst)` on the way in. The reversal is needed, but nothing says so. A learner will think the table is wrong. Add a comment: "store the reply direction".
- **waf-and-proxies**
  - "(both explained in the web application skill)" points to a skill not in this guide. Point to the `sec.appsec` chapter.
- **segmentation-nac**
  - table says Staff may reach "internet, DMZ". The example's allow-list has `("staff", "dmz")` but no `("staff", "internet")`. The example does not test that pair, but it contradicts the table.
- **ids-ips-honeypots**
  - example uses "5 * mean" as the anomaly threshold. The body says "far above the usual rate" and gives no number. Say that the factor is a choice.
- **scanning-capture**
  - mistakes[2]: "Treating a closed result as safe. A filtered port may still hide a service behind a firewall." The sentence describes filtered ports, not closed ones. The intended mistake is probably "treating a filtered port as closed".
- **dos-ddos**
  - example is named `token_bucket`, but the body never explains a token bucket. The note says real systems refill tokens; the code does not. Explain the algorithm in one sentence first.
- **vpn-ipsec-wireguard**
  - terms: "tunnel" is defined as "wrapping one packet inside another so it can cross a network protected". The last word is garbled.
- **wifi-security**
  - analogy: "WPA3 a smart lock that each guest unlocks with their own pass". WPA3-Personal still uses one shared passphrase, so this analogy describes Enterprise mode, not WPA3 as the body defines it.
- **endpoint-protection** (network chapter)
  - example threshold `score >= 3` and the substring matches (`"spawned"`, `"downloaded"`) are not explained. The output is right; the rule is arbitrary.
- **cloud-security** (network chapter)
  - body: "Most cloud breaches are customer misconfigurations" is stated without a source. Say "many" or cite one.
- **host-hardening**
  - `ss -tuln` is shown with no explanation of the flags. Add "t and u for TCP and UDP, l for listening, n for numeric".
- **ssh-keys**
  - example is a config excerpt with no output. Fine. But "Disabling passwords closes the guessing route completely." is an overclaim; say "closes password guessing on SSH".

## sec.appsec (21 topics)

- **sql-injection**
  - body: "A well-known 2008-era payment-processor breach began this way." No name or source, so the claim cannot be checked. Name it or drop it.
- **other-injection**
  - example runs `sys.executable -c "..."` as a child process. A beginner must know that `-c` runs a string. Add one comment line.
- **csp-clickjacking-headers**
  - check: "What does frame-ancestors none do?" The body writes `'none'` with quotes, which is the correct CSP syntax. The check drops the quotes. Match the body.
- **csrf-cors**
  - analogy: "Someone forging your signature using a stamp you leave on the desk: the bank sees your stamp and accepts, unless the cheque also needs a secret code only you know." The analogy does not map clearly to cookies or tokens. Rewrite around a cookie.
- **xxe-deserialization**
  - example parses XML and JSON, but shows no XXE, so the flaw the topic is about is never demonstrated. The JSON line "json can hold only plain data, never code" is a print statement, not a result.
- **input-validation-uploads**
  - example checks only the extension: `ext = "." + name.rsplit(".", 1)[-1]`. The topic's mistakes list says "Checking only the file extension for uploads", and the controls table says "check the real content, not just the extension". The example does the mistake it warns about. Add a content check, or label the extension check as the weak version.
- **secrets-management**
  - example sets `os.environ["DEMO_API_KEY"]` in the same script and then reads it. This shows nothing about how a platform injects secrets. Say it is a stand-in.
- **memory-safety**
  - the C example only shows the guard, not the overflow. Say so, or show the unsafe version alongside.
  - trace table says "After copying 12 bytes", but `strcpy` also writes the terminating NUL. Minor.
- **race-conditions**
  - example makes two calls one after the other, so it cannot show a race. The note is correct, but the race itself is not reproduced. Use two threads, or say the example shows only the fixed query.
- **devsecops-testing**
  - table "Misses" column for SAST includes "false positives". A false positive is a property of the output, not something the tool misses. Move it.
- **llm-security**
  - example `run_tool(action, approved)` ignores `action`. Fine as a gate, but a learner may think the action name matters. Say it is a gate.

## sec.forensics (10 topics)

- **forensics-process-volatility**
  - table order puts "RAM" (order 2) before "Network state, routing and ARP tables" (order 3). RFC 3227 lists routing, ARP and process state before memory. Check the course's intended order against RFC 3227 and say which source is used.
- **evidence-acquisition**
  - example `image = bytes(original)` is a copy of bytes, so it shows nothing about write blockers or sectors. The note is right ("hashes the same"), but the topic's warning about write blockers is not demonstrated.
- **hashing-custody**
  - body: "Identical hashes prove the copy is exact." Strictly, a matching SHA-256 makes an accidental difference practically impossible. Use "practically prove".
- **timelines-siem**
  - body step 1: "convert every source to one time zone (usually UTC)". The example sorts `"HH:MM"` strings with no date and no time zone. A learner who copies this will sort wrongly across midnight. Add dates in the example.
- **mobile-windows-tools**
  - example compares ISO date strings with `>=`. This works only because the format is ISO; say so.

## sec.governance (23 topics)

- **risk-treatment**
  - example `choose()` applies a decision order: accept if below appetite, then reduce if the fix costs less than the loss, then transfer if insurable, else avoid. The body does not state this order. It says only "weighing cost against the reduction in risk". A learner cannot predict which branch fires. Add the order to the body.
- **vulnerability-scanning-and-patching**
  - example `priority()` adds `+3` for exposure and `+5` for exploitation. These weights are not explained, so the ranking looks arbitrary. Say the weights are a choice.
- **pentest-and-bug-bounty**
  - body: "Testing without this is a crime, not a test." This is an absolute claim that depends on jurisdiction. Say "usually illegal".
- **backups-3-2-1**
  - body: "3-2-1-1-0" is introduced before the second "1" and the "0" are defined in the same sentence. Clear on a second read. Minor.
- **privacy-principles**
  - example flags "kept too long" above 730 days. The body gives no numeric retention rule. Say the number is an example choice.
- **pii-and-breach-notification**
  - body says notify "where there is a real risk". The example notifies whenever any personal data is exposed, and its "moderate" or "high" labels have no defined cut-off. Say the example is simplified.
- **vendor-risk-management**
  - body tiers vendors as "high for those handling sensitive data or critical services; low for those with no access". The example uses `data == "none"` as "low". "No data" and "no access" are different. Align the wording.
- **cyber-insurance**
  - intro to the example says "The example estimates the net cost to the organisation." The code does not subtract the premium; it prints the premium separately. Say "net of the deductible and limit".
- **risk-assessment, risk-register-residual, quantitative-risk, policies-standards-procedures, security-frameworks, compliance-vs-security, data-classification, insider-threats-and-dlp, physical-security, disaster-recovery-business-continuity, security-awareness-training, change-and-configuration-management, security-metrics-kpis, ip-and-cyber-ethics, security-careers**: examples were checked and outputs match the code. No blocking issues.

---

## Clarity scores and the single biggest improvement, per skill

- **sec.principles: 4/5.** Clear, well paced, with a good first example. Biggest: correct the risk-formula contradiction in `security-vocabulary` and define public and private keys before `accountability` uses them.
- **sec.crypto: 3/5.** The strongest explanations sit next to the weakest claims. Dense examples print hex that cannot be checked by hand, several toy ciphers reuse a keystream, and one key claim is false. Biggest: fix the age-of-universe claim and label every toy primitive.
- **sec.pki: 4/5.** The handshake and chain-of-trust material is clear. Biggest: make the `forward-secrecy` example stop printing a false "cannot recover" line.
- **sec.access: 4/5.** Good analogies and a clear AAA split. Biggest: make the SSO example match the signature model the body describes.
- **sec.network: 4/5.** Clear layering and firewall rule order. Biggest: explain the reversed key in `stateful-firewalls` and reword the closed/filtered mistake.
- **sec.appsec: 4/5.** Clear injection and XSS framing. Biggest: make the upload example check content, not just extension.
- **sec.forensics: 4/5.** Good process order and evidence handling. Biggest: confirm the volatility order against RFC 3227 and fix the timeline example's time handling.
- **sec.governance: 4/5.** Clear management vocabulary and well-worked numbers. Biggest: state the decision order that `risk-treatment` uses.

## Repeated patterns worth fixing once

- Toy ciphers and signatures appear in many topics without a shared label. Add a single note that every toy primitive here is for teaching, with no nonce or padding, and is not secure.
- Several examples print outputs that depend on a hash or random value. Where the output is deterministic but unverifiable by hand, say so.
- Orphaned glossary terms: "credential stuffing" (cybercrime), "double extortion" (money-threats), "downgrade sentinel" (ssl-stripping-downgrade), "standing privilege" (privileged-access-and-jit).
- Forward references without a target: "covered in the next skill" (packet-filter-rules), "the web application skill" (waf-and-proxies), "the malware topics" (money-threats), "email authentication records" (phishing-and-identity-theft).

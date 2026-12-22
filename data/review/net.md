# Adversarial review: net domain, batches 2 to 5

Date: 2026-12-06. Scope: every question in `data/qbank/net-b2.json` to `net-b5.json` (200), and a spot-check of 10 questions from `data/qbank/net.json` (picked with `random.seed(7)`: net-b1-004, 005, 007, 010, 021, 024, 026, 035, 038, 042). No other files were touched.

Method: I solved each question blind before reading the key, then checked every fact and every distractor. I re-derived all arithmetic by hand (subnetting, MSS/MTU, BDP, RTO, Shannon/Nyquist, PoE, Amdahl, CPI and so on). Every `run` record is executed by `tools/verify_runs.py`. No `correct_index` was moved, so the split stays at 62/63/62/63.

## Changes

| id | problem found | fix |
|---|---|---|
| net-b2-029 | Ambiguous (author flag). The key depends on the DHCP client giving up before STP's 30 s listening plus learning delay. When a client falls back to 169.254 depends on the operating system: some fall back within seconds, and some Linux clients wait 45 to 60 s or never self-assign. | The stem now states the premise: the client self-assigns if no offer arrives within about 10 s. The explanation says the timeout varies by OS. Options and key are unchanged. |
| net-b2-035 | Ambiguous distractor (author flag). Option 3 said "The 10 Gb/s links cost more". Its reason is false, but the 10 Gb/s *path* really does cost more (2 against 1), so the clause reads as half true. | Option 3 now says "Each 10 Gb/s link costs more than the 1 Gb/s link, as cost rises with bandwidth", which is clearly false because each link costs 1. The explanation says each link costs 1 and only the path total differs. |
| net-b2-047 | Factual error in the explanation. It said 19 "drops the length bytes and the terminator", but that gives 17 bytes. 19 comes from sending the dotted name as 15 bytes of plain text, plus 4. | Explanation corrected. Key unchanged. |
| net-b3-031 | Clarity (author flag: very long expert stem). "A backup host's VLAN sees a steady flood ... reaching every port" was hard to parse. | Stem reworded and tightened: "Every port in a backup host's VLAN receives a steady flood of unicast frames addressed to that host ...". The facts, options and key are unchanged. |
| net-b4-011 | Giveaway. Option 2 ("Private addresses work across the internet, so the fault must be the phone's codec") stated something false as a premise, so it was easy to eliminate. | Replaced it with the plausible "The two ends chose different codecs, so each side discards the audio it receives". The explanation says codecs are agreed at call setup. |
| net-b4-016 | Giveaway. The stem said the fibre "was tied tightly round a post", and the key "A tight macrobend ..." echoed that word. The key was also the unique longest option (84 characters against 70 to 72). | Removed the hint from the stem. Key is now "A macrobend in the fibre, leaking much more light at longer wavelengths" (71, same as the others). The explanation now also covers the multimode-patch distractor. |
| net-b4-018 | Factual. The explanation put LEO satellites "a few hundred kilometres up", but some LEO constellations orbit at about 1,200 km. | Now reads "a few hundred to about 1,200 km up". |
| net-b4-047 | Formatting (author flag: odd snippet). The snippet was `cat /etc/resolv.conf` followed by the file's lines commented out. It also used a real domain, partner.com. | The snippet is now the file itself under a `# /etc/resolv.conf` header, and it still passes `bash -n`. The stem says "the /etc/resolv.conf below". The domain is now api.partner.example (still two dots, so the ndots logic is unchanged) in the stem, option 0 and the explanation. |
| net-b5-012 | Giveaway. Option 2 was a joke distractor: "Longer TCP handshakes, since the handshake encrypts the stream". | Replaced with "Firewall rules between the sites, allowing only the legacy app ports". The explanation says firewall rules leave traffic readable. |
| net-b5-017 | Ambiguous (author flag; the flag named b4-017, but the PoE question is b5-017). The key relies on class-based allocation, which the stem did not state. A switch that allocates by LLDP or measured draw powers more cameras. Distractor "7" was explained as 370 / 60, but that is 6.2. "24 is the port count" referred to a port count the stem never gave. | The stem now says it is a 24-port switch that reserves each port's full class maximum, and gives both 30 W at the port and 25.5 W at the device. Options are now 13 / **12** / 14 / 24. The new 13 is the round-up trap. The explanation covers each option and why the allocation rule matters. Key index unchanged (1). |
| net-b5-019 | Factual / neutrality. The explanation said "Channels 52 to 144" are DFS, but that range is region-specific. Option 0 ("reserved for aircraft ... banned there after dark") was a joke distractor. | The explanation now says "Many 5 GHz channels, channel 100 among them, share spectrum with radar, so regulators require ...". Option 0 is now "Channel 100 has a lower power limit, so the AP leaves it when clients fade". |
| net-b5-025 | Giveaway. Option 3 ("Convert each address to its MAC first") was impossible. | Replaced with a plausible wrong fix that still compares strings: "Sort on the last octet with key=lambda h: h.split('.')[-1] to skip the prefix". I checked that it gives the same wrong order. Explanation updated. |
| net-b5-037 | Giveaway. Option 2 ("OSPF needs both routers in one area ID, which a link cannot have") contradicted itself. | Replaced with "Both routers use the same router ID, so each discards the other". This is plausible, but it would break neighbour discovery and not ExStart/Exchange. Explanation updated. |
| net-b5-038 | Giveaway. Option 2 ("Load balancing turns TCP into UDP") was a joke. | Replaced with "Each ISP returns different DNS answers, so clients switch servers mid-session". The explanation says DNS cannot move a session that is already open. |
| net-b5-040 | Giveaway. Option 2 ("RST encrypts the final bytes") was a joke, which left only the mirrored pair 0/3 as real candidates. | Replaced with the real misconception "RST is only ever sent by firewalls, while endpoints always close with FIN". Explanation updated. |
| net-b5-041 | Factual error in the explanation. It said 3500 "adds the shift", but 3500 = 500 x 7, so it multiplies by 7. | Explanation corrected to "multiplies by 7 instead of by 2^7". |
| net-b5-043 | Giveaway. Option 3 ("the cable heats up") was a joke. | Replaced with "The ISP's policer slows the uplink, cutting every flow to a fraction of its rate". The stem's "no packets are lost" rules it out, because policers drop. Explanation updated. |
| net-b5-045 | Factual. With 0.1 % loss and a 150 ms RTT, Reno (Mathis) and CUBIC response functions give about 3 to 4 Mb/s, so the stem's "crawl at a few hundred Mb/s" was wrong by about two orders of magnitude. | Stem now says "crawl at a few Mb/s". Options and key unchanged. |
| net-b5-047 | Giveaway (author flag). In every component of the output, the key matched the majority of the options (304 three times, "v2" three times, no-body twice), so a test-wise guesser would pick it. Option "304 max-age=60 no-body" was implausible. | Options are now `304 "v2" no-body` (key) / `KeyError: 'etag'` (tests whether the reader sees the `.lower()`) / `304 "v2" body` / `200 "v2" body`. The key is no longer the centre option. A quotes-stripped option was rejected because the gate's normaliser makes it identical to the key. Explanation rewritten to cover each option. |
| net-b5-048 | Factual (version-dependent). The explanation implied that every client waits for the IPv6 timeout, but Happy Eyeballs clients (current browsers, curl) fall back within about 250 ms. | The stem now names "an older desktop client". The explanation says clients without Happy Eyeballs wait for the IPv6 connect timeout, while clients that race both families hide most of the delay. |
| net-b1-042 | Giveaway (spot-check). The key was the unique longest option by far (113 characters against 89 to 94). | Shortened the key to "TCP is a byte stream, so recv may return fewer bytes; loop until all 100 have arrived" (85). |
| net-b1-004 | Spot-check: a complete program without a `run` record. | Ran it and added `run: "236\n"`. |
| net-b1-010 | Spot-check: a complete program without a `run` record. | Ran it and added `run: "ETH[IP[TCP[GET]]]\n"`. |

## Checked, left unchanged

- net-b3-016 (author flag, Shannon): the code prints `316 166.2`. 20e6 x log2(1 + 316.23) = 166.19 Mb/s, so 166.2 is correct. Using SNR = 316 also rounds to 166.2. The hand figure of 166.1 comes from log2(316), which drops the "+1". The stem and explanation ("20 MHz x 8.31") are consistent. No change.
- net-b4-017 (named in the PoE flag): this is the Wi-Fi airtime question, and it is correct: 400 / 6 is about 67, so "more than 60 times". No change. The PoE question is net-b5-017, which was fixed above.
- net-b2-030: "for several minutes" is plausible for ARP cache lifetimes on some OSes. It does not affect the key.
- net-b3-044, net-b2-016: the key is the unique shortest option, but the distractors are genuine misconceptions. This is within the gate.

## Totals

- Questions reviewed: 210 (200 new + 10 spot-checked from net.json)
- Wrong keys fixed: 0
- Ambiguous questions fixed: 3 (net-b2-029, net-b2-035, net-b5-017)
- Factual errors fixed: 6 (net-b2-047, net-b4-018, net-b5-019, net-b5-041, net-b5-045, net-b5-048)
- Giveaways removed: 10 (net-b4-011, net-b4-016, net-b5-012, net-b5-025, net-b5-037, net-b5-038, net-b5-040, net-b5-043, net-b5-047, net-b1-042)
- Rewrites: 0
- Other edits (clarity, snippet format, added run records): 4 (net-b3-031, net-b4-047, net-b1-004, net-b1-010)
- Unchanged: 187

Length bias across the 250 questions: the correct answer was the unique longest option in 29 questions before review and 26 after; it was the unique shortest in 28 before and 29 after. Both are well under the 40 % limit.

## Gates (final run)

    python3 tools/verify_qbank.py data/qbank/net.json data/qbank/net-b*.json --per-domain 250
    questions=250 domains=1
      net   n=250 bloom={'recall': 50, 'application': 75, 'debugging': 75, 'architecture': 50} idx={0: 62, 1: 63, 2: 62, 3: 63} code=75
    PASS
    python3 tools/verify_runs.py data/qbank/net.json data/qbank/net-b*.json
    ran 40 programs; 40/46 code_trace questions are checked by running
    PASS

## Not resolved

- Six code_trace questions in net.json still have no `run` record, because they were outside the 10-question spot-check: net-b1-003, 014, 020, 028, 034, 040. All are complete programs, so records could be added in a later pass.

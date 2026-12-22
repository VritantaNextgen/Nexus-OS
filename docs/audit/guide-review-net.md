# Guide review: net.json (learner walkthrough)

Reviewed as a motivated beginner, topic by topic, in file order. Source: `data/guides/net.json` (8 skills, 141 topics). Only issues where I got stuck or found an error are listed. Quotes are short.

## net.cpu (31 topics, all reviewed)

Clarity: 3/5. Biggest improvement: add a one-line definition of "flag", "status register", "compare" and "borrow" where they first appear, because the ALU topic uses them before defining them.

- **cpu-fetch-decode-execute**: "splits it into operands" uses "operand" before the term list; the body's "(what to do it to)" covers it, so minor. The example stores instructions and data in one dict but the text never says so, and `else: break` treats any unknown op as HALT, which the topic never mentions.
- **number-systems**: the example "101101" is a palindrome, so the stated rule "remainders from last to first" cannot be checked by a learner. The mistake "writing the remainders from first to last" is not demonstrated. Suggest a non-palindrome such as 45 vs 6 traced in the table.
- **floating-point**: "Exponent" is used for two things: the field, and the power in "2^(exponent - 127)" (which is the stored field, not the true power). The body says "a sign, a scale and the significant digits" where "scale" is never defined.
- **logic-gates**: "A' " prime notation is used in "`A . A' = 0`" but the body only says "a bar for NOT". The table has no NOT column, while the bullet list says "NOT: flips one bit".
- **combinational-circuits**: the 6+7 trace labels columns 0 to 3 without saying column 0 is the least significant bit. "carry-lookahead" appears with no explanation.
- **multiply-divide-algorithms** (advanced): Booth's algorithm is named and described ("reads the multiplier bits in pairs") but never traced, so a learner cannot predict its steps. Restoring division is described but the example only gives the output `(9, 2)`; no table shows how 9 and 2 arise. The mistake "counted one at a time" is garbled.
- **alu-flags-registers**: "status register", "compare" and "borrow" (in the C row, "a subtract needed a borrow") are never defined. The worked example is clear, and all outputs check out.
- **sequential-logic**: "a latch changes whenever its input does" (mistakes list) is not stated in the body, which only says a latch holds a bit until reset. The example `Register.tick` simply assigns and does not model a clock edge, so it does not illustrate the topic's main point. The body uses "clock" in the flip-flop paragraph before the clock paragraph defines it.
- **control-unit-and-rtl**: "MAR" and "MDR" are never expanded or listed in terms; their meaning is only implied by the table. Fine otherwise, and the example output matches.
- **isa-risc-cisc-assembly**: FACTUAL: "CISC machine may do `ADD [x],[y]` in one" describes a memory-to-memory add that x86 does not allow in one instruction. Suggest `ADD [x], reg` or a generic "CISC may add a memory operand directly". The example's last line `["LOAD x", ...].__len__()` and the hard-coded "vs CISC: 1" print a number that is not computed from anything; it looks like evidence but is not.
- **instruction-formats-addressing**: the table reuses the header "Operand 3, memory[3]=7..." and the cell "Direct: memory[3] = 7" where the value used is 7; a learner may read it as the operand. Clear otherwise; all example outputs check out.
- Check questions: all marked answers are correct in topics 1-14. The distractor "It runs after the OS recompiles it automatically" in isa-risc-cisc-assembly is plausible but a learner could be confused about whether recompilation happens; fine as a distractor.

- **compile-assemble-link-load**: FACTUAL: "Interpreted languages such as Python skip assemble and link ... it reads your source while running." CPython compiles source to bytecode before running it, so the sentence misleads. The example's `call helper` placeholder and addresses are clear and the output checks out.
- **cpu-performance**: "tick" and "cycle" are used as if they were the same ("Its inverse is the cycle time") but the topic never says one tick is one cycle. Worked numbers (3.0 s vs 2.0 s, 1 s check) all verify.
- **amdahl-law**: formula and table verify (100/19 about 5.3; limit 10). The sentence "gain at most 5 percent" mixes time saved with speedup. The example prints `10.000000000000002`, which will puzzle a beginner; round it.
- **pipelining**: tick table, k + n - 1 formula and example output all verify. No issue found.
- **pipeline-hazards**: the data-hazard snippet gives "R1 is written in WB (tick 5)" and "needs R1 in ID (tick 3)" but never says the instructions start at tick 1, so "that costs 2 ticks" cannot be derived by the learner. The example `stalls()` returns hard-coded numbers that look like a derivation.
- **branch-prediction**: "taken" and "not taken" are never defined in the body. "right over 95 percent of the time" is an unsourced figure. The loop and alternating example outputs (4 of 20, 10 of 20) verify by hand.
- **superscalar-ilp**: "practical ILP is about 2 to 4" is unsourced. "register renaming" is only explained in parentheses-style prose, not in the terms list. The 1/2/4-wide schedule outputs (5, 3, 3) verify.
- **parallel-hardware**: "gains about 20 to 30 percent" for hyper-threading is an unsourced figure. The SIMD and 4-core partial sums (28, 32, 36, 40, total 136) verify.
- Check questions in 15-22: all marked answers are correct (2, 3, 1, 2, 3 patterns verified). The 1-bit vs 2-bit "why" wording in branch-prediction is correct but the option text is hard to parse.

- **memory-hierarchy**: the "Ticks at 3 GHz" column does not match the latency column: 1 ns at 3 GHz is about 3 ticks, not 1 (L1 "about 1 ns" shown as 4 ticks). Marked "rough", but a learner will not see why. "latency" is used in the table header before the terms list defines it. The example's `scaled < 3600` branches print "0.0 minutes" for a register, which reads oddly. Arithmetic in the body (4 min, 3.5 days, about six months) verifies.
- **memory-types-storage**: "Needs refresh ... every few milliseconds" is loose; DRAM rows are typically refreshed within a window of about 64 ms. "flash" is used in the ROM paragraph before the SSD bullet defines it. Rotation maths (8.33 ms, 4.17 ms average) verifies. Transistor counts (51539607552, 8589934592) verify.
- **cache-basics**: AMAT figures (6, 3.5), example output (12 hits, 4 misses, AMAT 26.0) and check answer (7) all verify. The example has no capacity limit, so it cannot show the "capacity" or "conflict" misses the body lists.
- **cache-mapping**: "Blocks used in the order 0, 4, 0, 4, 0, 4" with the table (6 misses; 2 misses, 4 hits) verifies. The index/tag/offset split is stated but the bit widths are never worked, so a learner cannot split a real address. Minor.
- **cache-replacement-writes**: LRU (3 misses) and FIFO (4 misses) traces verify against the body's "A B A C A" description. The write-policy numbers in the example (100 and 1) are typed in as constants, not computed. "a write buffer hides some of it" uses "write buffer" without definition. The mistake "For one large scan it can be as bad as any other policy" is not discussed anywhere in the body.
- **virtual-memory-tlb**: address 0x3A7C to frame 7 gives 0x7A7C, and the TLB hit/miss trace verifies. "How the OS chooses pages is covered in the operating-systems domain" points outside this guide with no link.
- **io-organization**: the example's cost constants (`handler_cost = 50`, `setup_cost = 60`) are invented and never stated in the body, so "interrupts: cost 50000" and "DMA: cost 110" look like results of the text. The polling line is a fixed string, not a computation. The body also says "bus arbitration decides who goes first" with no tie back to the earlier topic beyond a name.
- **interrupts-exceptions-traps**: the body says "An interrupt is one of three related events", yet the table defines "Interrupt" only as "a hardware device". The generic and narrow uses of "interrupt" conflict. The body says the vector table is "an array of handler addresses" but the example uses a dict of names. The check and summary are correct.
- **booting**: "partition table (MBR or GPT)" and "partition" are used with no definition. "BIOS" is not expanded. The example just prints a list of stages, which restates the body rather than demonstrating anything. Check answer (bootloader) is correct.
- Check questions in 23-31: keyed answers verified (memory-hierarchy 1, memory-types 1, cache-basics 3, cache-mapping 1, cache-replacement 2, virtual-memory 1, io 2, interrupts 2, booting 1). No ambiguous check found in this group.

## net.cpu summary
Clarity: 3/5 (strong worked examples; weaker on undefined jargon and on tick vs cycle). Biggest improvement: define each term at first use and add one worked trace for Booth and restoring division, which are only asserted.


## net.layers (8 topics, all reviewed)

- **what-is-a-network**: example neighbour lists and check (answer 1) verify. No stuck points. Minor: "Three words describe every network" is followed by a list that includes "protocol", which is later used with "TCP/IP" in the same paragraph before it is explained.
- **packet-vs-circuit-switching**: FACTUAL-ISH / unexplained model. "35 users with very low chance of overload" cannot be predicted from the text. The example uses a binomial model (35 users, each active 10 percent of the time, overload at 11 or more active), which gives 0.0004 (verified). The body never states the independence assumption or the binomial model, so the number looks pulled from nowhere.
- **layers-and-tcpip-model**: the example numbers the TCP/IP layers 5 to 1, while the next topic (OSI) numbers Application 7. The two numbering schemes are never reconciled in this topic. Table, check (answer 2) and summary are correct.
- **encapsulation**: FACTUAL / naming conflict. The body says Ethernet adds "a trailer with a checksum", but the next topic (error-detection) says Ethernet uses a CRC-32 frame check sequence. The example's `ttl = 3` loop does not match the frame it prints, which shows `ttl=64`, so the example shows two different TTL values. The "dropped after 3 routers" line is set by the loop count, not by the packet. Check answer 2 and its explanation are correct.
- **error-detection**: the Ethernet trailer is called "checksum" here and "CRC" in the topic before. Parity, checksum and CRC examples verify, including CRC-32 values (0xfd24c049, 0x8e5d4de9) checked by running `zlib.crc32`. The table cell "some rare patterns" for CRC misses is vague; say which patterns.
- **hamming-code**: FACTUAL. "Hamming(7,4) corrects any single-bit error and detects (but cannot fix) two." The plain code does not reliably detect double errors; it can miscorrect them. Double detection is what the next sentence (SECDED, overall parity bit) adds, so the body contradicts itself. Also "Cost: 3 extra bits for 4 data bits, falling to 8 for 64 data bits" uses "falling" for a number that rises; the overhead ratio falls. The encode/correct example verifies (0110011, error at 6). Check answer (5) is correct.
- **packet-capture**: the 20-byte IPv4 table and the struct-based example verify (version 4, length 40, TTL 64, protocol 6, addresses 192.168.1.10 and 203.0.113.5). The example builds bytes by string concatenation, which is hard to read. The body never says the capture starts at the IP header rather than an Ethernet header, so a learner who opens Wireshark will see a different first byte.
- Check questions in net.layers: every keyed answer was checked against its own topic text and verifies.


## net.layers summary
Clarity: 4/5. Biggest improvement: fix the Hamming(7,4) double-error claim and the Ethernet "checksum" versus CRC naming, and make the encapsulation example's TTL match the packet it prints.

## net.physical (20 topics, all reviewed)

- **signals-and-line-coding**: NRZ/Manchester strings (HHHHLL; LHLHLHLHHLHL) and the one NRZ level change verify. The check (answer 1) and its explanation are correct. No stuck points.
- **transmission-modes**: the example's half-duplex (2.5 s) and full-duplex (2.0 s) times verify, but the example silently assumes equal rates in both directions and uses MB/s while the text talks about Gb/s; say so. Otherwise clear.
- **topologies**: the link counts (star 4/10/100; full mesh 6/45/4950) verify. The `n(n-1)/2` rule is stated in the body. No stuck points.
- **impairments**: 3 dB gives 0.501 and 10 dB gives 0.1, and SNR 20 dB verifies; check answer (a quarter, option 1) is correct.
- **capacity-limits**: Nyquist (6000, 12000) and Shannon (29902) outputs verify (recomputed: 3000 x log2(1001) = 29901.7). The body uses "symbol" ("More levels per symbol") before the terms list defines it. The formulas are the hard part; the sentence "a receiver can only tell a limited number of levels apart" is the only bridge to Shannon, so a learner cannot predict why more levels stop helping.
- **multiplexing**: CONTRADICTION. The body says "the receiver tells which part belongs to which stream by position ... not by labels", but the example puts a label on every sample (`('A', 1)`, `('B', 10)`) and demultiplexes by label. The example demonstrates the opposite of the rule it is meant to support. Demux output verifies as written.
- **twisted-pair**: the table and example (wire A and B values, difference 2.0, -2.0, 2.0, 2.0, bits 1 0 1 1) verify. The check (answer 0) is correct. The mirror-image explanation is clear.

- **cabling-categories**: the crossover pin-swap, the T568B colour list, the PoE budget (12 of 24) and the check (12, answer 2) all verify. The body says "a crossover cable swaps ... pins 1 and 2 with pins 3 and 6", which a learner needs to connect with the example's indices (0, 2 and 1, 5); the mapping is never stated. Clear overall.
- **coax-legacy**: "Coax has a shielded coaxial layout" in the summary is circular. The shared-bus example (10 / 20 = 0.5 Mb/s) is arithmetic only; the "switched star: each user keeps 10 Mb/s" line assumes no uplink bottleneck, which is not said. Check answer (1) is correct.
- **fibre-principle**: the critical angle (80.6 degrees from the normal, 9.4 from the axis), speed in glass (202562 km/s) and 0.494 ms delay verify. The body says "shallow angle" and then "grazing angle", and the example uses "from the wall's normal", so a beginner must reconcile two angle conventions; state once which angle is meant. Check answer (1) is correct.
- **fibre-hardware**: the loss sum (6.5 dB, 9.5 with margin, link ok) verifies, but the example uses a 14 dB budget while the body says "for example 5 dB", and "4 * 0.5" connectors are not explained against "Connector pair 0.5 dB". The body says the link passes if loss plus margin is "below" the budget; the code uses "<=". Check (answer 1) is correct.
- **ofc-system**: amplifier count (4 on 400 km at 80 km spacing) and the chain listing verify. The "every 50 to 100 km" in the body and the 80 km in the example are different numbers with no link explained. Check (answer 1) is correct.
- **broadband-access**: the PON fair-share numbers (78.1 and 104.2 Mb/s) verify. "a passive splitter, which has no power and nothing to break" overstates; passive parts can fail. "Many homes often share one fibre" is awkward. "Most DSL is asymmetric (ADSL, VDSL)" is loose, since VDSL2 can run symmetric. Check (answer 0) and its why are correct.

- **wireless-media**: the GEO figures (0.239 s one hop, 0.477 s request and reply) and the check (answer 1, about 143,000 km) verify. INCONSISTENT: the body says LEO "cut this to tens of milliseconds", but the example shows LEO request and reply at 7.3 ms (propagation only, one satellite hop per leg). The example omits routing and processing, so it undercuts the body's figure.
- **multiple-access**: ALOHA (about 18 percent, about 37 percent) and CSMA figures are standard. The example (seed 4: success, success, collision) verifies, but its model is "unique minimum random pick wins", which the body never describes; the example does not show listening or ACKs, so it cannot be predicted from the text.
- **wifi-fundamentals**: the example's ACK is hard-coded (`acked = attempt == 3`), so "ACK" at attempt 3 is a scripted outcome, not a result of the backoff. The backoff values it prints (2, 2, 16 for seed 1) are never used to decide anything. Check answer (1) and its why are correct.
- **wifi-standards**: the rate table matches the usual published maxima. The example (100 Mb/s x 40/20 = 200, x 80/20 = 400, two streams 800) uses a linear scaling model that is never stated; the body lists channel width, modulation and MIMO as separate gains. Check (answer 0) is correct.
- **wifi-channels**: CONTRADICTION. The example's overlap rule `abs(a - b) * spacing < width_mhz` (spacing 5, width 20) treats channels 1 and 5 (diff 4, 20 MHz apart) as clear. The check's "Channels need roughly 25 MHz separation ... five channel numbers" says 1 and 5 overlap. The mistake "Channels 4 and 8 overlap neighbours" is also not supported by the example, which calls 4 and 8 clear. The rule the learner is given is inconsistent.
- **wireless-security**: the entropy numbers (37.6, 51.7, 77.5 bits) verify, but the body never mentions entropy or why a 4- or 6-word passphrase is strong, so the example floats unconnected. Check (answer 1) is correct; the table and WPA history are correct.
- **short-range-cellular**: battery-life numbers (458 days; 2.8 hours) verify with the 220 mAh and average-current inputs, but the average currents (0.02 mA, 80 mA) are asserted, not explained. The table and cellular text are consistent. Check (answer 2) is correct.
- Overall net.physical check questions: all keyed answers verify.


## net.physical summary
Clarity: 4/5. Biggest improvement: fix the multiplexing example, which labels every sample even though the text says streams are told apart by slot or band, and reconcile the wifi-channels overlap rule with the 25 MHz check.

## net.addressing (15 topics, all reviewed)

- **ipv4-structure**: the binary table, `to_int` (3232235813) and 2^32 all verify. The check (answer 3) is correct. The body says "Both are needed" about IP and MAC before explaining last-hop delivery; acceptable. No stuck points.
- **classful-addressing**: class ranges, host counts (16,777,214; 65,534; 254) and the classifier output verify. Check (150 is class B, answer 1) is correct. Clear.
- **cidr-subnet-masks**: /26 = 255.255.255.192, /27 = 255.255.255.224, the four /26 subnets and the example output verify. The "Quick way to count mask bits" paragraph is terse; it lists 128, 192, ... "are 1 to 8 bits" without saying which octet value maps to which count. Clear otherwise.
- **subnet-ranges**: CONTRADICTION. "Every subnet reserves two addresses" and "a subnet with h host bits has 2^h - 2 usable hosts" are stated flatly, but the last paragraph says a /31 "uses both" and a /32 names one host. A beginner who reads the first claim as a rule is then surprised. Worked /26 values (.0, .63, .1, .62, 62 usable) verify.
- **same-subnet-and-gateway**: the AND worked example (37 AND 192 = 0; 70 AND 192 = 64) and the example output verify. The body points to "ARP (explained in the switching skill)"; check that the switching skill actually explains ARP before relying on it (checked in the next section). Check (answer 1) is correct.

- **vlsm**: FACTUAL ERROR in the mistakes list: "Forgetting the two reserved addresses when sizing: 62 hosts need a /25, not a /26." 62 usable hosts fit exactly in a /26 (64 addresses, 2^6 - 2 = 62). The table (/25, /26, /28 for 100, 50, 10) and the example output verify, and the check (/27 for 30 hosts) is correct.
- **supernetting-summarisation**: the third-octet table, the /22 summary, and the collapse outputs (`/22`; `/24, /23, /24` for the non-aligned set) verify. Check (answer 1) is correct. Clear.
- **private-public-special**: the RFC 1918 block sizes and the classifier output (10.4.5.6 private ... 172.32.0.1 public ... 169.254.7.7 link-local) verify. The body sentence "it wanted DHCP and found none" is ungrammatical and hard to parse ("when it wanted DHCP" should say "when DHCP gave it nothing"). Check (answer 1) is correct.
- **nat-pat**: the translation trace (40001, 40002, 40001 reuse, reverse lookup to 192.168.1.11:50000) verifies. The example's `reverse` lookup depends on the table keys, which a learner may not follow without a note. The statement "IPv6 has enough addresses that NAT is not needed" is a broad claim without a source. Check (answer 0) is correct.
- **dhcp**: the DORA table and the example trace (50, 51, then 50 again for the same MAC) verify. "lease 24h" is printed but expiry and renewal are never simulated, so the example shows only half the lease story; the body does explain renewal at half the lease time. Check (answer 1, Offer) is correct.

- **ipv6**: the compression example, loopback and link-local checks, the /32 size (2^96) and the check (`2001:db8::1`, answer 0) verify. The body's "IPv6 replaces ARP with the Neighbor Discovery protocol" uses ARP before any ARP explanation in this chapter. Otherwise clear.
- **ipv6-transition**: BUG in the example. `inner = tunnel.split("| ", 1)[1].rstrip("]")` strips both closing brackets, so the printed "unwrapped" packet is `IPv6[... | data` with the bracket missing. The example presents a malformed payload as the result of unwrapping. Check (answer 1) and protocol 41 are correct.
- **multicast-anycast**: the classification output (unicast, multicast, multicast, broadcast) verifies. The "multicast streams on the sender link: 1" line is a typed constant, not a result. Check (answer 2) is correct.
- **address-planning**: INCONSISTENT. The table gives the Students group "Need (with growth) 125" on a /25, but the DHCP range ".10 - .120" covers only 111 addresses, fewer than the stated need. The example output (gateways .1, .129, .193, .225; usable 126, 62, 30, 2) verifies. The check (60 + 20 percent gives /25) is correct, though the body suggests 25 to 50 percent growth and the check uses 20 percent, which a learner may notice.
- **cloud-networking**: the example uses a boolean `source_is_internal` in place of CIDR matching and ignores the allow/deny action, so it does not model the rules the table describes. Output matches its own logic. Check (answer 1) is correct.
- Addressing forward references to check in net.switching: ARP (used in same-subnet-and-gateway and ipv6) and VLAN (used in address-planning).

## net.addressing summary
Clarity: 4/5. Biggest improvement: fix the VLSM mistake (62 hosts fit a /26) and the broken unwrap example in ipv6-transition, then reconcile the Students DHCP range with the 125-host need.


## net.switching (13 topics, all reviewed)

- **network-devices**: the device-layer table and check (router, answer 3) are correct. The example's switch line is a typed sentence, not computed. Clear.
- **mac-addresses**: the unicast/multicast and local-bit output (0, 0) for 3c:22:fb:5a:10:9e verifies, as do the broadcast check and 48 bits. The body's "lowest bit ... next bit" description is clear. No stuck points.
- **ethernet-frame**: the frame table, EtherType values, 46-1500 payload and 64-byte minimum all verify. The example builds a 64-byte frame and the hex header matches. Cosmetic: the example prints `0x800` where the table says `0x0800`. Check (answer 1) is correct.
- **switch-learning**: the three-step trace (flood to 2 and 3; forward to 1; forward to 2) and the example output verify. This is the clearest topic in the chapter. Check (answer 1) is correct.
- **collision-broadcast-domains**: the domain table (hub 1/1, switch 8/1, router 4/4) verifies. The example hard-codes each device's answer rather than deriving it, so it restates the table. Check (two switches, one broadcast domain, answer 1) is correct.
- **ethernet-standards**: the naming rule and speed table verify. The example prints `1.2 MB/s` for 10 Mb/s, which is 1.25 rounded by Python's round-half-to-even; a learner will read it as a wrong number. Use `.2f`. Check (answer 1) is correct.
- **arp**: the five-step exchange and the example trace (request, reply, then cache hit) verify. "for a minute or so on many systems" is loose; cache lifetimes vary widely by operating system. Check (gateway MAC, answer 1) is correct and well explained.

- **vlan-basics**: the per-VLAN broadcast example (port 1 reaches [2, 3]; port 5 reaches [4, 6]) and the check (answer 1) verify. The body points to "the routing skill" for inter-VLAN forwarding, which is not part of this chapter; say "see net.routing" or drop the reference.
- **trunking-inter-vlan**: the 802.1Q layout and VLAN ID range (1 to 4094) are correct; check (answer 1) is correct. The example does not insert or remove a tag at all; it only parses a string the author wrote, so the tag mechanics are asserted, not shown. The opening sentence ("The cable is a trunk port link") is awkward.
- **spanning-tree**: the triangle example (root S1; active S1-S2 and S1-S3; blocked S2-S3) verifies. The example hard-codes the root as "S1" instead of electing it from bridge IDs, so it shows the result of election, not the election. Timers (30 to 50 s for STP; RSTP in a second or two) are correct. Check (answer 1) is correct.
- **link-aggregation**: the hash trace (links 2, 3, 0, 2; same flow same link) verifies. The hash uses only the last octet of each address, which the body does not say. Check (single flow capped at 1 Gb/s, answer 2) is correct and well argued.
- **datacentre-networks**: VXLAN overhead (50 bytes) and the 24-bit VNI count verify. FACTUAL-ish: the example prints `VLAN IDs: 4096`, while the body says "limited to 4094 IDs" (4096 minus two reserved). The leaf-spine diagram is hard to read: the slashes do not show that every leaf reaches every spine. Check (answer 0) is correct.
- **lower-layer-attacks**: OVERSTATEMENT. The ARP-spoofing defence says "TLS so interception reveals nothing", but the packet-capture topic (net.layers) says TLS hides only payloads while "addresses, ports, sizes and timing remain visible". Reconcile. The SYN example (200 wanted, space 128) is a counter, not a model of half-open state or timeouts, so it proves nothing about the defence. Check (answer 1) is correct.

## net.switching summary
Clarity: 4/5. Biggest improvement: make the ARP-spoofing and TLS claim consistent with the packet-capture topic, and make the STP example derive the root from bridge IDs instead of hard-coding it.


## net.routing (18 topics, all reviewed)

- **network-types**: the PAN/LAN/MAN/WAN table and reach outputs verify; check (WAN, answer 2) is correct. "slower per pound spent" uses a currency reference that reads oddly; cosmetic.
- **internet-structure**: the hop counts (4 and 2) verify, but the peering case's "2" is typed in, not computed. "using BGP" appears before BGP is named or defined anywhere in the body; add a parenthetical. Check (IXP, answer 1) is correct.
- **routing-table**: the longest-prefix outputs (10.1.2.0/24 via R2; 10.1.0.0/16 via R3; 0.0.0.0/0 via R4) verify. "the router prefers the lower administrative cost" uses a term ("administrative cost") that is never defined; a beginner cannot follow the tie-break. Check (answer 1) is correct and the mistake list is good.
- **forwarding-ttl**: the TTL countdown (R1 to 0 discarded at R1) verifies. The check (TTL 1 gives a discard and an error, answer 2) matches the encapsulation topic. Clear.
- **ipv4-header**: the struct example and its printed fields (version 4, 20 bytes, total 1500, TTL 64, protocol 6, DF True) verify. The body says "The example reads a real header", but the example builds the header itself and leaves the checksum field at 0 without saying so, which conflicts with the body's claim that the checksum detects damage. Check (fragmented at 1500, answer 1) is correct.
- **icmp-tools**: the traceroute TTL trace (hops 1 to 3 time exceeded; 4 echo reply) verifies, and the ICMP type table is correct. The example hard-codes the destination reply instead of deriving it. Check (answer 1) is correct and the "routers announce themselves" trap is useful.

- **static-dynamic**: "administrative distance" is used in the floating-route sentence without a definition (the previous topic used "administrative cost", so the term is inconsistent too). The static-vs-dynamic example (A fails, dynamic picks B, static still points to A) verifies. Check (static default route, answer 1) is correct.
- **distance-vector**: the RIP trace (C to B to A, cost 2) and the count-to-infinity description verify. The example reproduces the counting sequence (A 4, 6, ... 16; B 3, 5, ... 15) correctly, but its `update` function takes an unused `dist` parameter, which may confuse a reader tracing the code. Check (16 means unreachable, answer 2) is correct. The "one 10 Mb/s hop beats two 10 Gb/s hops" mistake is a good point.
- **link-state**: the Dijkstra example (B 1, C 3, D 4) verifies by hand (A to C via B costs 3 beats the direct 5; D via C costs 4). The Dijkstra steps are clear. Check (flooding plus one shared map, answer 1) is correct.
- **bgp**: the path-selection example (the pref-200 route wins; the loop route is rejected) and check (local preference beats path length, answer 1) verify. Clear. The example's routes all share one origin AS with no explanation; acceptable.
- **eigrp-isis**: the classic EIGRP metric (7680 for 1 Gb/s; 284160 for 10 Mb/s) verifies against the stated formula. Check (feasible successor, answer 1) is correct. The mistake "Calling EIGRP link-state" is the right warning.
- **mpls**: the label-swap trace (17 to 42 to 99, then pop) verifies. MISMATCH: the body says "Egress router removes the label", but the example has R3 (a middle router) do the pop and then hand to egress. Penultimate-hop popping is real, but the topic does not name it. Check (label, answer 1) is correct.

- **inside-router**: the queue trace (sent 13, dropped 2, queue 0) verifies by hand. The body's "1.5 Gb/s into 1 Gb/s" paragraph is clear. Check (queue grows then drops, answer 0) is correct.
- **acl-firewall**: the ACL outputs (permit 443, permit 22, deny udp 53, deny 3389) verify. The example's last rule is written as an explicit deny while the body says the rule is "implicit deny"; say so. Check (answer 1) is correct and explains the first-match trap.
- **first-hop-redundancy**: the active/standby trace (R1, then R2, then R1 again) verifies. "Preempt" is shown in the example's comment but never explained in the body, so a learner cannot tell why R1 takes the role back. Check (answer 1) is correct.
- **sdn**: the flow-table outputs (out1, out2, send to controller) verify. The example uses exact equality on fields, which the body does not say. Check (answer 1) is correct.
- **ppp-hdlc**: the bit-stuffing trace verifies by hand (`0111111011111` becomes `011111010111110`, and the 01111110 flag does not appear). The check (111111 stuffs to 1111101, answer 1) is correct. The body's "PAP ... CHAP" description is clear.
- **wan-technologies**: the example's `pick()` returns the first eligible link in dictionary order, not the best one, so its "web" result (mpls) does not show the SD-WAN "best link" behaviour the body describes. Table is qualitative and consistent. Check (answer 1) is correct.

## net.routing summary
Clarity: 4/5. Biggest improvement: define "administrative distance/cost" once and explain BGP and preemption before use.


## net.transport (16 topics, all reviewed)

- **bandwidth-latency**: the worked numbers (0.12 ms transmission, 5 ms propagation, BDP 1,000,000 bits) and the check (answer 1) verify. Clear.
- **ports-sockets**: the port ranges and the example's three distinct connections verify. The body's "The web is on 443 because standards bodies agreed numbers" is accurate. Clear.
- **udp**: the example checksum (0xece2) was recomputed by running the code and matches. The header and use-case list are correct. Check (voice call, answer 1) is correct.
- **tcp-header**: the struct example (ports, seq 1000, header 20 bytes, window 65535, SYN) verifies, and the byte positions "13th and 14th" are correct. Check (ACK 5100, answer 2) is correct.
- **handshake**: the seeded example (ISN 637 and 261; ACKs 638 and 262) was recomputed and matches. The diagram and step text agree. Check (third message acknowledges the server's number, answer 1) is correct.
- **seq-ack**: CONTRADICTION. The body says "After three duplicates the sender resends 500 to 999 at once (fast retransmit)", but the table and trace show only two duplicate ACKs (the 1000 and 1500 arrivals). A learner following the table would expect fast retransmit to fire too early or not at all. Add a third arriving segment or say "two" and explain. The example output (500, 500, 500, 500, then 2000) verifies. Check (ACK 1000, answer 0) is correct.

- **arq**: the busy-percentage example (1.0, 9.9, 99.0) and the GBN/SR resend lists verify; check (idles about 99 percent, answer 1) is correct. The table of receiver windows is clear. The sentence "TCP is a sliding-window design that behaves like selective repeat when it uses SACK" appears only here and is not explained (SACK is undefined in this chapter).
- **flow-vs-congestion**: the min(rwnd, cwnd) outputs verify and check (12 KB, answer 1) is correct. The closing comparison ("Compare the two as a driver and the road: the passenger ... the driver ...") mixes two images and does not map cleanly onto flow versus congestion; rewrite.
- **retransmission-rto**: the RTO formulas match RFC 6298 (SRTT, RTTVAR updated from the old SRTT, RTO = SRTT + 4 x RTTVAR, 1 s minimum). The example trace (RTO 175.0, 178.8, ...) follows those formulas. Check (RTO rises, answer 1) is correct.
- **congestion-control**: the cwnd trace (1, 2, 4, 8, 16, 17, 18, 19, 20, then 10) verifies against the example and matches the body's table. Check (cwnd 20 plus three duplicate ACKs gives 10, answer 1) is correct. "modern systems start at 10" is correct for initial window 10 but not explained as a standard.
- **tcp-termination**: the four-way close and the example's state names (FIN_WAIT_1, CLOSE_WAIT, LAST_ACK, TIME_WAIT) match standard TCP for the closing side. The body lists "FIN_WAIT" without the _1/_2 suffix, which a learner may find confusing next to the example's FIN_WAIT_1. Check (TIME_WAIT for lost ACK and stray segments, answer 1) is correct.

- **tcp-variants**: the AIMD fairness trace verifies (gap 60 to 30 to 15 to 7.5, and the example's 30.0, 15.0, 7.5 after the first halvings). Check (additive growth plus halving, answer 0) is correct. "Reno ... climbs too slowly on fast long-distance links" is a fair summary.
- **quic-http3**: the round-trip counts (2 for TCP plus TLS 1.3, 1 for QUIC, 0 on resume) and the check (connection ID survives a network change, answer 1) are correct. The example's `round_trips` helper is contrived (it returns 1 + 1 rather than a model), but the printed values (160, 80, 0 ms) follow from the body.
- **sctp-dccp**: the stream example (stream 1 blocked by a1, stream 2 delivers b1 and b2) and the TCP "ABC" contrast verify. Check (SCTP with multi-streaming, answer 1) is correct.
- **qos-shaping**: the token-bucket trace verifies (sent 4, 3, 2, total 9). But the example drops the unsent remainder and keeps no backlog, so it behaves like policing, while the body calls the same bucket a shaping device. The magic `want * 4` is unexplained. Check (token bucket with saved tokens, answer 1) is correct.
- **load-balancing**: the least-connections trace (s1, s2, s3, then s1, s3, s1 after s2 fails; totals 3, 1, 2) verifies. The example counts requests served and never decrements, so it is not a least-*active*-connections model as the body describes. Check (health checks, answer 1) is correct.

## net.transport summary
Clarity: 4/5. Biggest improvement: resolve the fast-retransmit contradiction in seq-ack (two duplicates in the table, three in the text), and make the qos-shaping example either queue or be relabelled as policing.


## net.app (20 topics, all reviewed)

- **client-server-p2p**: the upload arithmetic (100 GB versus 1 GB plus 99 GB shared) verifies. Check (bulk file sharing, answer 1) is correct. Clear.
- **dns-hierarchy**: the resolver walk (root, then TLD, then authoritative) and the example's label order verify. Check (authoritative server, answer 2) is correct and explains cache versus authority. The tree diagram is readable.
- **dns-records**: the zone example (A 93.184.216.34; MX sorted so mail.shop.example is tried first; CNAME for www) verifies. The "CNAME cannot sit beside other records" and apex rules are correct. Check (MX first, answer 2) is correct.
- **dns-caching**: the TTL trace (authority at 0; cache at 40 and 299; authority again at 310) verifies against the example output. Clear and useful.
- **http-structure**: the parsed response (200 OK, headers, body "hello", length check True) and the request line verify. The body's sample exchange uses bare LF line endings while HTTP requires CRLF; the example uses CRLF. The body mentions "cookies (a later topic)", which should be checked in this chapter.
- **http-methods-status**: the method table and status classes are correct. Check (same end state, answer 1) is correct. MINOR: the example's second DELETE returns 204 again, but the check's "why" says the response code may differ; the example never shows a differing code (a 404 on the second call would demonstrate it).
- **http-connections**: the three timing totals (300, 200, 100 ms) verify. The body states the one-round-trip handshake assumption clearly. Check (avoid repeated handshakes, answer 1) is correct.

- **cookies-sessions**: the Set-Cookie output, the session lookup and check (cookie lets stateless server recognise user, answer 1) verify. The body lists `SameSite=Lax` in the Set-Cookie example but the code omits it; harmless. Clear.
- **web-caching-proxies**: the conditional-request trace (200, 304, then 200 with new body) verifies, and check (reuse stored copy on 304, answer 1) is correct. Clear.
- **https-tls**: the Diffie-Hellman example (A 8, B 19, shared secret 2 on both sides) verifies, but it uses tiny numbers (p = 23) and the text never says these are toy values, so a beginner may think the scheme is that small. The "chain ok" check is a stub that looks up the last name in a set; it does not verify signatures, though the body says the browser "checks each signature". Check (name and IP visible, answer 1) is correct.
- **vpn-ipsec**: the XOR "encryption" output matches the code and is labelled as a stand-in for AES. Check (gateway addresses and encrypted data, answer 1) is correct. The body's "consumer VPN moves trust" paragraph is accurate.
- **email-protocols**: the MX lookup line and the 165-byte message size verify. The "dialogue" printed in the example is only the client side and does not show the server replies that the body's SMTP transcript includes, so the example and the transcript differ in shape. Check (IMAP, answer 1) is correct.
- **file-transfer**: the passive-mode parse (192.0.2.10, port 195 x 256 + 80 = 50000) verifies. Check (answer 2) is correct. The port table is accurate.

- **ssh-telnet**: the fingerprint comparison (True for the same key, False for a changed key) verifies. The example hashes the textual key line rather than the public-key blob that real SSH fingerprints use; say "illustrative". Check (stop and verify, answer 1) is correct.
- **snmp-ntp-syslog**: the NTP offset (0.2 s) and delay (0.1 s) verify against the standard formulas, and the syslog priority (34) is right. Check (synchronised log timestamps, answer 1) is correct. Clear.
- **cdn-streaming**: the adaptive-bitrate choices (1080, 720, 480, 240) and the 0.94 hit ratio verify. The 0.9 and 0.6 safety factors and the 10-second buffer threshold are unexplained magic numbers in the example. Check (lower quality to keep playing, answer 1) is correct.
- **websockets-mqtt-rest**: the RFC 6455 accept value for the sample key (s3pPLMBiTxaQ9kYGzzhZRbK+xOo=) and the MQTT wildcard matches (True, True, False) verify. Clear. Check (publish-subscribe, answer 1) is correct.
- **ldap-smb-sip-rpc**: the DN and SIP parsing outputs verify. Check (RTP carries audio, answer 1) is correct. The body says "Microsoft's Active Directory speaks LDAP" without stating it is an LDAP directory service; acceptable.
- **automation-monitoring**: the template output and top-talker totals (10.0.0.5 with 1400) verify. The example shows templating, but nothing demonstrates idempotence, which is the point the check asks about. Check (repeat without duplicate changes, answer 1) is correct.
- **ids-ips**: the signature alerts and brute-force threshold outputs verify. Check (IPS in line can block, answer 0) is correct. Clear.

## net.app summary
Clarity: 4/5. Biggest improvement: make the examples that stand in for real mechanisms (XOR for AES, toy Diffie-Hellman numbers, the TLS chain stub, the adaptive-bitrate magic numbers) say so in the text, and give the TCP-fast-retransmit-style claims one consistent count.


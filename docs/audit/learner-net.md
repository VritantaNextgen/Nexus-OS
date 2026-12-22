# Beginner test: Networks & Hardware (net.*)

Method: each skill read as a beginner who has only the skill's `t`, `aha`, `mis` and every lesson caption (`x`) in order, from `site/lessons/net.js` and `data/curriculum_graph.json`. Captions are the only prose; the interactive visuals were not seen. Prerequisites from other domains (`prog.types`, `os.fs_admin`, `db.sql`) were assumed known at a basic level and their lessons were not read.

## Scores

| Skill | Title | Clarity (1-5) |
|---|---|---|
| net.cpu | CPU architecture | 3 |
| net.layers | OSI & TCP/IP layers | 3 |
| net.physical | Copper, fibre & Wi-Fi | 2 |
| net.addressing | IP addressing & subnetting | 3 |
| net.switching | Switching, VLANs & ARP | 4 |
| net.routing | Routing, LAN & WAN | 3 |
| net.transport | TCP, UDP & congestion | 2 |
| net.app | DNS, HTTP & URL journey | 2 |

Five weakest: net.physical (2), net.transport (2), net.app (2), net.cpu (3), net.routing (3). net.layers and net.addressing are tied at 3 and sit just behind.

---

## net.cpu: CPU architecture (3/5)

- Terms used without definition: bus, memory cell, control unit, operands, flags, carry, JC, "tick", clock rate, cache, "the top bit", the `LOAD A,[8]` notation.
- First lost: "The CPU copies that memory cell across the bus into the instruction register (IR)." Neither "bus" nor "memory cell" is defined, so the learner cannot tell where memory sits relative to the CPU.
- Caption 2 ("The control unit splits the instruction into an operation and its operands, then opens the right paths.") says "opens the right paths", which is a picture with no description.
- Caption 5 says "clock speed is only one of three factors" but never names the three. The learner has to infer them.
- Missing: a one-line definition of bus and memory; a picture of CPU next to RAM; a three-line program traced through the four steps with register values written out; a real-world tie-in (what a "3 GHz" label means).
- Questions nothing answers:
  1. What is a "bus", and why does data have to cross one at all?
  2. Step 4 says memory is "a slower trip across the bus" and caches "exist in between". What is a cache, and how much faster is it?
  3. What are the "three factors" behind run time, and what is a "tick" on a real chip?

## net.layers: OSI & TCP/IP layers (3/5)

- Terms used without definition: layer (the whole idea is never defined), header, segment, port number, sequence number, TCP, IP, TTL/"hop limit", Ethernet, frame, checksum, MAC address, switch, router, OSI.
- First lost: "HTTP and TCP are separate layers: one is the letter, the other the tracked envelope." The skill's central word, "layer", is never defined, and the letter/envelope analogy is not mapped onto what a learner can see.
- Caption 3 says "wraps the segment" but "segment" was never introduced.
- Caption 6 says the OSI model "gives layers their numbers", yet the seven layers and their numbers are never listed.
- Missing: a definition of "layer" and "header"; the seven OSI names with numbers; a worked example of one request's bytes stacked as nested boxes; a plain statement of why stacking helps (each layer can change without the others).
- Questions nothing answers:
  1. Is a "layer" software, hardware, or just a rule about who talks to whom?
  2. Which OSI number does TCP have, and which does IP have?
  3. Caption 5 says a switch reads only the Ethernet header. What does "read" mean for a machine, and why does a router read one more header than a switch?

## net.physical: Copper, fibre & Wi-Fi (2/5)

- Terms used without definition: threshold, sample, mirror image (of a voltage), refractive index, total internal reflection (named, only half-explained), multimode, single-mode, micrometre, Gb/s, full duplex, backoff, acknowledgement, airtime, pulse smear.
- First lost: "Light meeting the wall at a grazing enough angle cannot escape and reflects completely." "Refractive index" and "grazing" are undefined, so the reason light cannot escape is not visible to a beginner.
- Caption 2 ("the receiver subtracts one from the other: the signal doubles and the shared noise cancels") is clear only if "mirror image" of a voltage is understood, which is not explained.
- Caption 4 explains single-mode fibre by saying multimode "smear[s] each pulse", but "pulse" and "smear" are not defined, and the advantage is stated as a number ("10 km and more") with no picture.
- The misconception "Bandwidth and latency are the same thing" is never addressed in any caption. Bandwidth and latency appear nowhere in the text.
- Missing: a picture of a light ray bouncing in a core; a plain definition of refractive index; a glossary for the two fibre modes with a real use for each (home versus undersea); a comparison of Wi-Fi with wired Ethernet in one sentence a beginner can repeat; a definition of bandwidth versus latency.
- Questions nothing answers:
  1. What is the difference between bandwidth and latency, and why does the skill's own misconception list them as the same?
  2. Which fibre would a school or a city buy, and why?
  3. Why does Wi-Fi need random waits and acknowledgements at all? What does "backoff" mean?

## net.addressing: IP addressing & subnetting (3/5)

- Terms used without definition: octet, NAT (expanded only as "address translation"), prefix, mask, network address, broadcast address, host bits, bitwise AND, default gateway, ARP (used in caption 5 before the switching skill explains it), MAC.
- First lost: "The mask writes the same thing as an address: 26 ones then 6 zeros is 255.255.255.192." No binary grid is shown, so a learner cannot see why 26 ones becomes that dotted number.
- Caption 5 ("a host ANDs the destination with its own mask") relies on a bitwise AND that is never shown in a truth table or example, so the central test of the lesson is not reproducible.
- Caption 5 names ARP, a forward reference to the next skill with no pointer.
- Caption 3 mentions host bits set to 0 and 1 without showing the binary; the claim "a /24 has 256 addresses but 254 usable hosts" is repeated from the misconception but the reason is stated only in passing.
- Missing: one worked example (192.168.1.37/26 with network and broadcast addresses written out); a bitwise AND example; a definition of octet; a one-line reason subnets exist; a note that ARP is the "next skill" for the MAC-lookup step.
- Questions nothing answers:
  1. How do I count the mask bits quickly without a calculator?
  2. What does an AND of two addresses look like on paper, and what if the answer is the same as the destination but the host is wrong?
  3. Why do we need subnets at all, and who decides how big each one is?

## net.switching: Switching, VLANs & ARP (4/5)

- Terms used without definition: port (used constantly, never defined), MAC table (called "the table" only), flood (defined in caption 2 by example), broadcast, the notation `ff:ff:ff:ff:ff:ff`, VLAN (named in the title and never expanded), ARP (never expanded).
- First lost: "It broadcasts an ARP request to ff:ff:ff:ff:ff:ff, which every port receives." The hexadecimal address is not explained, and "broadcast" and "request" are not defined. The learner also does not know who "A" is at this point beyond the step 1 example.
- The hook says a hub "repeats to everyone", but no caption ever mentions a hub, so the comparison the aha promises is missing from the prose.
- Caption 5 says "Traffic between VLANs has to go through a router", which depends on the routing skill that comes later.
- Missing: a one-sentence definition of port; a one-sentence definition of VLAN ("virtual LAN") with an everyday use; a hub-versus-switch comparison; a line showing what the table contains after each step.
- Questions nothing answers:
  1. Why do hosts ignore frames addressed to someone else, if the switch sends them everywhere it does not know?
  2. What happens when a switch forgets a MAC address, and how long does it remember one?
  3. Why would a school want two VLANs on one switch instead of two switches?

## net.routing: Routing, LAN & WAN (3/5)

- Terms used without definition: default gateway, routing table, next hop, prefix, longest prefix, `0.0.0.0/0` (notation), directly connected, backbone, "full tables", R1 and R3 (R3 has no introduction).
- First lost: "R3 finds the destination on a network it is directly connected to and delivers it there." R3 has never been introduced, the route R1 to R3 is never described, and R2 is skipped, so the reader cannot place the router.
- Contradiction: caption 1 says the packet carries "a time to live (TTL) of 64", but `net.layers` caption 3 calls the same field "a hop limit called TTL". A beginner gets two explanations and no reason why the field exists (loop protection). The caption then says the router "lowers TTL by one", which makes sense only with the hop-count meaning.
- Caption 5 uses `0.0.0.0/0` without explaining the notation, and "only the largest backbone routers carry full tables" assumes the learner knows what a backbone and a full table are.
- Missing: a text picture of the network (laptop to R1 to R2 to R3 to server); a three-row routing table with a worked lookup; one sentence on why TTL exists; a definition of the `/0` notation.
- Questions nothing answers:
  1. Who fills a router's routing table: an administrator, or does the router learn it?
  2. Why does TTL count down rather than measure seconds, and what happens when it reaches zero?
  3. If two rows match with the same prefix length, which one wins?

## net.transport: TCP, UDP & congestion control (2/5)

- Terms used without definition: SYN, SYN-ACK, ACK (named in order, never expanded), starting sequence number (partly), segment, cwnd (first used in caption 3, never expanded or defined), window, round trip, slow start (named, mechanism given), duplicate ACK, lossy (title), congestion.
- First lost: "the client sends SYN with a starting sequence number, the server answers SYN-ACK with its own, and the client confirms with ACK." Three acronyms appear before the learner knows what any of them is, and the purpose of three messages (instead of two) is never stated.
- Caption 3: "The sender may have up to cwnd segments sent but not yet acknowledged." This is the first time "cwnd" appears, and the full name "congestion window" is never given.
- Caption 4 says the window "doubles each round trip" but gives no numbers (1, 2, 4, 8 segments), so the doubling cannot be checked.
- Caption 5: "After three duplicates the sender resends at once and halves cwnd, then grows by one segment per round trip." This describes a second growth phase but never names it, and "duplicates" is not defined.
- The title promises a "lossy network", but "loss" is never defined.
- Missing: expansions for SYN, ACK and cwnd; a text timeline of the handshake; a table of cwnd values per round trip; a definition of loss and round trip; a real-world use (why video calls and file downloads both rely on it).
- Questions nothing answers:
  1. Why does the handshake need three messages rather than two?
  2. What does the window do when the network is empty, and when does slow start end?
  3. Why halve the window after a loss instead of stopping, and what is UDP used for instead?

## net.app: DNS, HTTP & what happens when you type a URL (2/5)

- Terms used without definition: DNS (never expanded), recursive resolver, A record, root server, authoritative server, cache (partly), TLS (never expanded), TLS hello, certificate, port 443, GET, Host header, cookie, 200 OK.
- First lost: "It asks a recursive resolver, usually run by your network or provider, for the A record of www.shop.example". "Recursive resolver" and "A record" are both undefined, and the learner is not told what DNS stands for.
- Caption 2 is the worst break: "the root server, which points to the servers for example., which point to the servers for shop.example." The domain tree ("." root, ".example", "shop.example") is never described, and the stray dot after "example" reads as a typo.
- Caption 4: "the TLS hello usually carries it in plain text." This contradicts the lesson's own promise of privacy ("The content is now private") and the learner has no way to resolve it.
- Caption 5 uses GET, a Host header, a cookie and 200 OK without definitions. The claim that "HTTP itself remembers nothing" is useful but arrives without an example of a session.
- Missing: a text diagram of the domain tree; a definition of DNS and TLS; a plain statement that a port is a numbered door (443 is the web's standard door); a worked request and response in text; a "why it matters" line on DNS privacy.
- Questions nothing answers:
  1. What other kinds of DNS record are there besides A, and why are there so many?
  2. If TLS protects the content, why can the network still see the site name?
  3. What is a port, and why is the web on 443 and not on some other number?

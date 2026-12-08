/* Algorithm Lab, group dist-systems: logical clocks, consensus, gossip, failure detection, IDs,
   partitioning, rate limits, resilience, storage, messaging, leases, location and counting.
   Contract: docs/ALGO_BRIEF.md. The exact rules for every entry are in docs/algo_specs/dist-systems.md. */
(function () {
  'use strict';
  const A = (typeof window !== 'undefined' ? window : globalThis).NXALGO;
  const { H } = A;
  const r2 = (x) => Math.round(x * 100) / 100;
  const toks = (s) => String(s == null ? '' : s).trim().split(/\s+/).filter(Boolean);
  const T = (cols, rows, hl) => ({ view: 'table', cols, rows, hl: hl || {} });

  // Hash used by several entries: FNV-1a 32 bits, then the 32-bit finaliser (fmix32).
  function hash32(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b) >>> 0;
    h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35) >>> 0;
    h ^= h >>> 16;
    return h >>> 0;
  }
  const NAME = /^[A-Za-z0-9]+$/;
  function namesOf(s) {
    const t = toks(s);
    if (t.some((x) => !NAME.test(x)) || new Set(t).size !== t.length) return null;
    return t;
  }
  function bitLen(x) { let n = 0; while (x > 0) { n++; x = Math.floor(x / 2); } return n; }

  /* ---------- shared event language for the two logical-clock entries ---------- */
  // A = local step on A; A>B = A sends to B (B is a different process); A< = A receives the oldest waiting message.
  function parseEvents(s) {
    const evs = [];
    for (const t of toks(s)) {
      let m;
      if ((m = /^([A-D])$/.exec(t))) evs.push({ tok: t, kind: 'local', p: m[1] });
      else if ((m = /^([A-D])>([A-D])$/.exec(t)) && m[1] !== m[2]) evs.push({ tok: t, kind: 'send', p: m[1], q: m[2] });
      else if ((m = /^([A-D])<$/.exec(t))) evs.push({ tok: t, kind: 'recv', p: m[1] });
      else return { evs: null, bad: t };
    }
    return { evs, bad: null };
  }
  function procsOf(evs) {
    const s = new Set();
    evs.forEach((e) => { s.add(e.p); if (e.q) s.add(e.q); });
    return [...s].sort();
  }
  function genEvents(r) {
    const P = 'ABC', inbox = { A: 0, B: 0, C: 0 }, out = [], k = Math.floor(r() * 9);
    for (let i = 0; i < k; i++) {
      const p = P[Math.floor(r() * 3)], x = r();
      if (x < 0.3) out.push(p);
      else if (x < 0.65) {
        let q = P[Math.floor(r() * 3)];
        if (q === p) q = P[(P.indexOf(p) + 1) % 3];
        out.push(p + '>' + q); inbox[q]++;
      } else if (inbox[p] > 0) { out.push(p + '<'); inbox[p]--; } else out.push(p);
    }
    return { events: out.join(' ') };
  }
  const EVENT_INPUT = { key: 'events', label: 'Events (A, A>B, B<; separated by spaces)', type: 'text', default: 'A A>B B B< C C>A A< B>C D C<', max: 40 };

  /* ---------- table: Lamport logical clocks ---------- */
  A.add({
    id: 'lamport-clock', name: 'Lamport logical clocks', domain: 'swe', skill: 'swe.design', view: 'table', family: 'Logical clocks',
    summary: 'Give each event a number so that a cause always has a smaller number than its effect, without any real clock. Each process keeps a counter. A local step or a send adds one, and a send attaches the new counter to its message. A receive jumps to the larger of its own counter and the message counter, then adds one. A smaller number does not prove that one event caused the other, because unrelated events also get numbers. Lamport numbers respect causes, but they cannot detect concurrency.',
    complexity: [['Time per event', 'O(1)'], ['Space', 'O(number of processes)'], ['Guarantee', 'if a happened before b, then clock(a) < clock(b)'], ['Limit', 'clock(a) < clock(b) does not prove a happened before b']],
    legend: { write: 'new clock value' },
    code: ['set every clock to 0', 'for each event, in order:', '  local step or send: clock += 1', '  send: attach the new clock to the message', '  receive: clock = max(clock, message clock) + 1', '  record the event with its clock value', 'done: cause has a smaller number than effect'],
    inputs: [EVENT_INPUT],
    presets: [
      { label: 'Concurrent local events', values: { events: 'A B C' } },
      { label: 'A message chain', values: { events: 'A A>B B< B>C C<' } },
      { label: 'Receive with no message (no answer)', values: { events: 'B<' } },
    ],
    run({ events }) {
      const frames = [];
      const parsed = parseEvents(events);
      if (parsed.bad !== null) {
        frames.push({ line: 0, note: `"${parsed.bad}" is not an event. Write A (local step), A>B (A sends to B) or A< (A receives).`, ...T(['Step', 'Event'], [], {}) });
        frames.push({ line: 6, note: 'Stopped: no answer.', ...T(['Step', 'Event'], [], {}) });
        return { frames, result: null };
      }
      const evs = parsed.evs, procs = procsOf(evs);
      const cols = ['Step', 'Event', ...procs.map((p) => 'clock ' + p)];
      const clk = {}, inbox = {}, rows = [], stamps = [];
      procs.forEach((p) => { clk[p] = 0; inbox[p] = []; });
      const snap = (line, note, hl) => frames.push({ line, note, ...T(cols, rows.map((r) => r.slice()), hl) });
      snap(0, procs.length ? `Every process starts with clock 0. There are ${evs.length} events to read in order.` : 'No events, so every answer is empty.');
      for (let i = 0; i < evs.length; i++) {
        const e = evs[i];
        if (e.kind === 'local') {
          clk[e.p] += 1;
          rows.push([i + 1, e.tok, ...procs.map((q) => clk[q])]);
          stamps.push(clk[e.p]);
          snap(2, `${e.p} does a local step: clock becomes ${clk[e.p]}.`, { [`${rows.length - 1},${2 + procs.indexOf(e.p)}`]: 'write' });
        } else if (e.kind === 'send') {
          clk[e.p] += 1;
          inbox[e.q].push(clk[e.p]);
          rows.push([i + 1, e.tok, ...procs.map((q) => clk[q])]);
          stamps.push(clk[e.p]);
          snap(3, `${e.p} sends a message stamped ${clk[e.p]} to ${e.q}. The message waits in ${e.q}'s inbox.`, { [`${rows.length - 1},${2 + procs.indexOf(e.p)}`]: 'write' });
        } else {
          if (!inbox[e.p].length) {
            snap(4, `${e.p} tries to receive, but no message is waiting. A receive needs a message, so there is no answer.`);
            snap(6, 'Stopped: no answer.');
            return { frames, result: null };
          }
          const msg = inbox[e.p].shift(), old = clk[e.p];
          clk[e.p] = Math.max(old, msg) + 1;
          rows.push([i + 1, e.tok, ...procs.map((q) => clk[q])]);
          stamps.push(clk[e.p]);
          snap(4, `${e.p} receives stamp ${msg}. Its clock was ${old}, so it becomes max(${old}, ${msg}) + 1 = ${clk[e.p]}.`, { [`${rows.length - 1},${2 + procs.indexOf(e.p)}`]: 'write' });
        }
      }
      snap(6, 'Done. Each event now has a stamp, and every cause has a smaller stamp than its effect.');
      const final = {};
      procs.forEach((p) => { final[p] = clk[p]; });
      return { frames, result: { stamps, final } };
    },
    gen: genEvents,
    tests: [
      { input: { events: 'A B' }, expect: { stamps: [1, 1], final: { A: 1, B: 1 } } },
      { input: { events: 'A A>B B<' }, expect: { stamps: [1, 2, 3], final: { A: 2, B: 3 } } },
      { input: { events: '' }, expect: { stamps: [], final: {} } },
      { input: { events: 'B<' }, expect: null },
      { input: { events: 'A x' }, expect: null },
    ],
  });

  /* ---------- table: vector clocks ---------- */
  A.add({
    id: 'vector-clock', name: 'Vector clocks and concurrent events', domain: 'swe', skill: 'swe.design', view: 'table', family: 'Logical clocks',
    summary: 'Keep one counter per process inside every clock, so that comparing two events shows whether one happened before the other or whether they are concurrent. A local step or a send raises the process own entry by one, and a send attaches a copy of the whole vector. A receive takes the entry-by-entry maximum with the message vector, then raises its own entry by one. Two events are concurrent when neither vector is less than or equal to the other.',
    complexity: [['Time per event', 'O(number of processes)'], ['Space per event', 'O(number of processes)'], ['Guarantee', 'a before b exactly when vector(a) <= vector(b) and they differ'], ['Limit', 'the vector grows with the number of processes']],
    legend: { write: 'new entry' },
    code: ['set every vector to all zeros', 'for each event, in order:', '  local step or send: own entry += 1', '  send: attach a copy of the vector to the message', '  receive: vector = entry-wise max(vector, message), then own entry += 1', '  record the event with its vector', 'done: compare vectors to find concurrent pairs'],
    inputs: [EVENT_INPUT],
    presets: [
      { label: 'Two independent events', values: { events: 'A B' } },
      { label: 'Message makes one event follow another', values: { events: 'A A>B B<' } },
      { label: 'Receive with no message (no answer)', values: { events: 'B<' } },
    ],
    run({ events }) {
      const frames = [];
      const parsed = parseEvents(events);
      if (parsed.bad !== null) {
        frames.push({ line: 0, note: `"${parsed.bad}" is not an event. Write A (local step), A>B (A sends to B) or A< (A receives).`, ...T(['Step', 'Event'], [], {}) });
        frames.push({ line: 6, note: 'Stopped: no answer.', ...T(['Step', 'Event'], [], {}) });
        return { frames, result: null };
      }
      const evs = parsed.evs, procs = procsOf(evs), P = procs.length;
      const cols = ['Step', 'Event', ...procs];
      const V = {}, inbox = {}, rows = [], stamps = [];
      procs.forEach((p) => { V[p] = Array(P).fill(0); inbox[p] = []; });
      const snap = (line, note, hl) => frames.push({ line, note, ...T(cols, rows.map((r) => r.slice()), hl) });
      snap(0, procs.length ? `Every process starts with the all-zero vector. Read the ${evs.length} events in order.` : 'No events, so every answer is empty.');
      const hlAt = (p) => ({ [`${rows.length - 1},${2 + procs.indexOf(p)}`]: 'write' });
      for (let i = 0; i < evs.length; i++) {
        const e = evs[i];
        if (e.kind === 'recv') {
          if (!inbox[e.p].length) {
            snap(4, `${e.p} tries to receive, but no message is waiting. There is no answer.`);
            snap(6, 'Stopped: no answer.');
            return { frames, result: null };
          }
          const msg = inbox[e.p].shift();
          V[e.p] = V[e.p].map((x, k) => Math.max(x, msg[k]));
          V[e.p][procs.indexOf(e.p)] += 1;
          rows.push([i + 1, e.tok, ...V[e.p]]);
          stamps.push(V[e.p].slice());
          snap(4, `${e.p} takes the entry-wise maximum with the message, then raises its own entry: [${V[e.p].join(', ')}].`, hlAt(e.p));
        } else {
          V[e.p][procs.indexOf(e.p)] += 1;
          if (e.kind === 'send') inbox[e.q].push(V[e.p].slice());
          rows.push([i + 1, e.tok, ...V[e.p]]);
          stamps.push(V[e.p].slice());
          snap(e.kind === 'send' ? 3 : 2, `${e.p} raises its own entry: [${V[e.p].join(', ')}]${e.kind === 'send' ? ', and sends a copy with the message' : ''}.`, hlAt(e.p));
        }
      }
      const leq = (a, b) => a.every((x, k) => x <= b[k]);
      const concurrent = [];
      for (let i = 0; i < stamps.length; i++) for (let j = i + 1; j < stamps.length; j++) {
        if (!leq(stamps[i], stamps[j]) && !leq(stamps[j], stamps[i])) concurrent.push([i, j]);
      }
      const final = {};
      procs.forEach((p) => { final[p] = V[p].slice(); });
      snap(6, `Done. ${concurrent.length} pair(s) of events are concurrent: neither happened before the other.`);
      return { frames, result: { vectors: stamps, final, concurrent } };
    },
    gen: genEvents,
    tests: [
      { input: { events: 'A B' }, expect: { vectors: [[1, 0], [0, 1]], final: { A: [1, 0], B: [0, 1] }, concurrent: [[0, 1]] } },
      { input: { events: 'A A>B B<' }, expect: { vectors: [[1, 0], [2, 0], [2, 1]], final: { A: [2, 0], B: [2, 1] }, concurrent: [] } },
      { input: { events: '' }, expect: { vectors: [], final: {}, concurrent: [] } },
      { input: { events: 'B<' }, expect: null },
    ],
  });

  /* ---------- graph: Raft leader election ---------- */
  A.add({
    id: 'raft-election', name: 'Raft leader election with terms and votes', domain: 'swe', skill: 'swe.design', view: 'graph', family: 'Consensus',
    summary: 'In Raft, a leader is chosen by a majority of votes in a numbered term. A server that hears nothing from a leader becomes a candidate, moves to a new term, votes for itself and asks the others for votes. Each server votes at most once per term, and a newer term always wins, so two candidates cannot both win the same term. Real Raft randomizes the timeouts so that split votes are rare. This lab runs the timeouts in the order you type them, with no random timers, and a server can be marked unreachable for one election.',
    complexity: [['Messages per election', 'O(n): one request and one reply per reachable server'], ['Space', 'O(n) for terms and votes'], ['Guarantee', 'at most one leader per term'], ['Simplified here', 'no logs, no random timeouts, and vote replies do not change the candidate term']],
    legend: { active: 'candidate', done: 'leader', hit: 'granted a vote', miss: 'refused or unreachable', path: 'vote given' },
    code: ['each server starts as a follower in term 0 with no vote', 'when a server times out: term += 1, become candidate, vote for itself', '  send RequestVote to each reachable other server', '  if the request term is newer: adopt it, become follower, forget the vote', '  if the request term is older: refuse', '  if same term and no vote yet (or a vote for this candidate): grant', '  otherwise refuse (already voted this term)', 'if votes reach a majority (floor(n / 2) + 1): become leader', 'done: the leader is the highest-term leader, if any'],
    inputs: [
      { key: 'servers', label: 'Number of servers (S1, S2, …)', type: 'int', default: '5', lo: 2, hi: 5 },
      { key: 'script', label: 'Timeouts: Sk, or Sk~Sa,Sb if those cannot be reached', type: 'text', default: 'S1~S3,S4,S5 S2', max: 60 },
    ],
    presets: [
      { label: 'Lost vote, then a newer term wins', values: { servers: '3', script: 'S1~S3 S2' } },
      { label: 'Vote already given (refused)', values: { servers: '3', script: 'S1~S3 S3~S1' } },
      { label: 'No majority reachable', values: { servers: '5', script: 'S1~S2,S3,S4,S5' } },
    ],
    run({ servers, script }) {
      const n = servers, nm = (i) => 'S' + (i + 1), maj = Math.floor(n / 2) + 1;
      const term = Array(n).fill(0), voted = Array(n).fill(null), role = Array(n).fill('follower');
      const frames = [], elections = [];
      const view = (hl) => {
        const nodeHl = {}, nodeLabel = {}, edges = [], edgeHl = {};
        role.forEach((r, i) => {
          if (r === 'leader') nodeHl[nm(i)] = 'done';
          else if (r === 'candidate') nodeHl[nm(i)] = 'active';
          nodeLabel[nm(i)] = 't' + term[i] + ' ' + r;
        });
        voted.forEach((v, i) => { if (v !== null && v !== i) { edges.push([nm(i), nm(v), 1]); edgeHl[H.ek(nm(i), nm(v), true)] = 'path'; } });
        return { view: 'graph', directed: true, weighted: false, nodes: role.map((_, i) => ({ id: nm(i) })), edges, nodeHl: Object.assign(nodeHl, hl || {}), edgeHl, nodeLabel };
      };
      const put = (line, note, hl) => frames.push(Object.assign({ line, note }, view(hl)));
      const bad = (t) => {
        put(-1, `"${t}" is not a valid step. Write Sk (server k times out) or Sk~Sa,Sb (those servers cannot be reached). Servers run from S1 to S${n}.`);
        put(8, 'Stopped: no answer.');
        return { frames, result: null };
      };
      const plan = [];
      for (const t of toks(script)) {
        const m = /^S([1-9]\d*)(?:~(S[1-9]\d*(?:,S[1-9]\d*)*))?$/.exec(t);
        if (!m || +m[1] > n) return bad(t);
        const c = +m[1] - 1;
        const unreach = m[2] ? m[2].split(',').map((x) => +x.slice(1) - 1) : [];
        if (unreach.some((i) => i < 0 || i >= n || i === c)) return bad(t);
        plan.push({ c, unreach: new Set(unreach) });
      }
      put(-1, `All ${n} servers start as followers in term 0 with no vote. Timeouts are handled one at a time, in the order given.`);
      for (const p of plan) {
        const c = p.c;
        term[c] += 1; role[c] = 'candidate'; voted[c] = c;
        let votes = 1;
        put(1, `${nm(c)} times out, moves to term ${term[c]}, becomes a candidate and votes for itself.`, { [nm(c)]: 'active' });
        for (let i = 0; i < n; i++) {
          if (i === c) continue;
          if (p.unreach.has(i)) { put(2, `${nm(i)} cannot be reached, so it gets no request and gives no vote.`, { [nm(i)]: 'miss' }); continue; }
          put(2, `${nm(c)} asks ${nm(i)} for its vote in term ${term[c]}.`, { [nm(c)]: 'active', [nm(i)]: 'compare' });
          if (term[c] > term[i]) {
            const was = role[i];
            term[i] = term[c]; role[i] = 'follower'; voted[i] = null;
            put(3, `${nm(i)} sees the newer term ${term[i]}${was !== 'follower' ? ', so it steps down to follower' : ''} and forgets its old vote.`, { [nm(c)]: 'active', [nm(i)]: 'compare' });
          }
          if (term[c] < term[i]) put(4, `${nm(i)} is already in the newer term ${term[i]}, so it refuses.`, { [nm(c)]: 'active', [nm(i)]: 'miss' });
          else if (voted[i] === null || voted[i] === c) { voted[i] = c; votes++; put(5, `${nm(i)} grants its vote to ${nm(c)}.`, { [nm(c)]: 'active', [nm(i)]: 'hit' }); }
          else put(5, `${nm(i)} already voted for ${nm(voted[i])} in term ${term[i]}, so it refuses.`, { [nm(c)]: 'active', [nm(i)]: 'miss' });
        }
        const won = votes >= maj;
        if (won) role[c] = 'leader';
        elections.push({ candidate: nm(c), term: term[c], votes, won });
        put(7,won ? `${nm(c)} has ${votes} of ${n} votes, a majority (${maj} needed), so it leads term ${term[c]}.` : `${nm(c)} has ${votes} of ${n} votes, which is not a majority (${maj} needed). The election fails.`, { [nm(c)]: won ? 'done' : 'active' });
      }
      let leader = null, best = -1;
      role.forEach((r, i) => { if (r === 'leader' && term[i] > best) { best = term[i]; leader = nm(i); } });
      const terms = {}, votedOut = {};
      for (let i = 0; i < n; i++) { terms[nm(i)] = term[i]; votedOut[nm(i)] = voted[i] === null ? null : nm(voted[i]); }
      put(8, leader ? `Done. ${leader} leads term ${best}.` : 'Done. No leader: no candidate reached a majority.');
      return { frames, result: { leader, terms, voted: votedOut, elections } };
    },
    gen(r) {
      const n = 3 + Math.floor(r() * 3), k = 1 + Math.floor(r() * 5), out = [];
      for (let i = 0; i < k; i++) {
        const c = 1 + Math.floor(r() * n);
        let s = 'S' + c;
        if (r() < 0.4) {
          const others = [];
          for (let j = 1; j <= n; j++) if (j !== c && r() < 0.5) others.push('S' + j);
          if (others.length) s += '~' + others.join(',');
        }
        out.push(s);
      }
      return { servers: n, script: out.join(' ') };
    },
    tests: [
      { input: { servers: 3, script: 'S1' }, expect: { leader: 'S1', terms: { S1: 1, S2: 1, S3: 1 }, voted: { S1: 'S1', S2: 'S1', S3: 'S1' }, elections: [{ candidate: 'S1', term: 1, votes: 3, won: true }] } },
      { input: { servers: 3, script: 'S1~S2,S3' }, expect: { leader: null, terms: { S1: 1, S2: 0, S3: 0 }, voted: { S1: 'S1', S2: null, S3: null }, elections: [{ candidate: 'S1', term: 1, votes: 1, won: false }] } },
      { input: { servers: 3, script: 'S1~S3 S2' }, expect: { leader: 'S2', terms: { S1: 2, S2: 2, S3: 2 }, voted: { S1: 'S2', S2: 'S2', S3: 'S2' }, elections: [{ candidate: 'S1', term: 1, votes: 2, won: true }, { candidate: 'S2', term: 2, votes: 3, won: true }] } },
      { input: { servers: 3, script: 'S1~S3 S3~S1' }, expect: { leader: 'S1', terms: { S1: 1, S2: 1, S3: 1 }, voted: { S1: 'S1', S2: 'S1', S3: 'S3' }, elections: [{ candidate: 'S1', term: 1, votes: 2, won: true }, { candidate: 'S3', term: 1, votes: 1, won: false }] } },
      { input: { servers: 3, script: '' }, expect: { leader: null, terms: { S1: 0, S2: 0, S3: 0 }, voted: { S1: null, S2: null, S3: null }, elections: [] } },
      { input: { servers: 3, script: 'S4' }, expect: null },
    ],
  });

  /* ---------- table: Raft log replication and commit index ---------- */
  A.add({
    id: 'raft-log-replication', name: 'Raft log replication and commit index', domain: 'swe', skill: 'swe.design', view: 'table', family: 'Consensus',
    summary: 'The leader appends each new entry to its own log, then copies missing entries to its followers. An entry is committed once a majority of servers store it, and the commit index is the highest such entry. The commit index only moves forward, and real Raft commits only entries from the current term, so a committed entry stays in the log. This lab keeps one leader in one term with three servers and a copy that always succeeds, so it skips leader changes and conflicting logs.',
    complexity: [['Time per copy', 'O(entries missing on that follower)'], ['Space', 'O(log length) per server'], ['Guarantee', 'an entry at or below the commit index is stored on a majority'], ['Simplified here', 'one term, no failures, no conflicting logs']],
    legend: { write: 'changed' },
    code: ['the leader starts with an empty log; commit index = 0', 'on a new client entry: append it to the leader log', 'send each follower the entries it lacks; it stores them', 'the leader records how far each follower matches', 'commit index = highest N of the current term stored on a majority (leader counts)', 'the commit index never moves back', 'done: entries up to the commit index are safe to apply'],
    inputs: [{ key: 'ops', label: 'Steps: + (new entry), S2 or S3 (copy to that server)', type: 'text', default: '+ + S2 + S3 S2', max: 60 }],
    presets: [
      { label: 'Entry stored on two servers commits', values: { ops: '+ S2' } },
      { label: 'Only the leader has the newest entry', values: { ops: '+ S2 S3 +' } },
      { label: 'Unknown step (no answer)', values: { ops: 'S1' } },
    ],
    run({ ops }) {
      const frames = [], L = { S1: [], S2: [], S3: [] }, match = { S1: 0, S2: 0, S3: 0 };
      let commit = 0;
      const rowOf = { S1: 0, S2: 1, S3: 2 };
      const snap = (line, note, hl) => frames.push({
        line, note,
        ...T(['Server', 'Log (entry numbers)', 'Match index'], ['S1', 'S2', 'S3'].map((s) => [s, L[s].length ? L[s].join(' ') : '(empty)', match[s]]), hl),
        vars: { 'commit index': commit },
      });
      snap(0, 'The leader S1 starts with an empty log. The commit index is 0.');
      for (const t of toks(ops)) {
        if (!['+', 'S2', 'S3'].includes(t)) {
          snap(0, `"${t}" is not a step. Use + (new entry), S2 or S3 (copy to that server).`);
          snap(6, 'Stopped: no answer.');
          return { frames, result: null };
        }
        if (t === '+') {
          L.S1.push(L.S1.length + 1); match.S1 = L.S1.length;
          snap(1, `A client adds entry ${L.S1.length} to the leader's log. It is not committed yet: only S1 stores it.`, { [`0,1`]: 'write' });
          continue;
        }
        const have = L[t].length, need = L.S1.length;
        if (have < need) {
          L[t] = L.S1.slice();
          snap(2, `The leader sends ${t} the entries it lacks (${have + 1} to ${need}). ${t} stores them and replies.`, { [`${rowOf[t]},1`]: 'write' });
        } else snap(2, `${t} already has every entry, so there is nothing to copy.`);
        match[t] = need;
        snap(3, `The leader records that ${t} matches up to entry ${need}.`, { [`${rowOf[t]},2`]: 'write' });
        const sorted = [match.S1, match.S2, match.S3].sort((a, b) => b - a);
        const cand = sorted[1];
        if (cand > commit) {
          commit = cand;
          snap(4, `Two of three servers store entry ${commit}, a majority, so the commit index moves to ${commit}.`);
        } else snap(4, `No newer entry is on a majority, so the commit index stays at ${commit}.`);
      }
      snap(6, `Done. Commit index ${commit}: entries up to it are safe to apply.`);
      return { frames, result: { commit, logs: { S1: L.S1.slice(), S2: L.S2.slice(), S3: L.S3.slice() } } };
    },
    gen(r) {
      const k = Math.floor(r() * 9), out = [];
      for (let i = 0; i < k; i++) { const x = r(); out.push(x < 0.4 ? '+' : x < 0.7 ? 'S2' : 'S3'); }
      return { ops: out.join(' ') };
    },
    tests: [
      { input: { ops: '' }, expect: { commit: 0, logs: { S1: [], S2: [], S3: [] } } },
      { input: { ops: '+' }, expect: { commit: 0, logs: { S1: [1], S2: [], S3: [] } } },
      { input: { ops: '+ S2' }, expect: { commit: 1, logs: { S1: [1], S2: [1], S3: [] } } },
      { input: { ops: '+ S2 S3 +' }, expect: { commit: 1, logs: { S1: [1, 2], S2: [1], S3: [1] } } },
      { input: { ops: 'S1' }, expect: null },
    ],
  });

  /* ---------- graph: gossip spread ---------- */
  A.add({
    id: 'gossip-spread', name: 'Gossip protocol: rounds to reach every node', domain: 'swe', skill: 'swe.design', view: 'graph', family: 'Gossip and failure detection',
    summary: 'Gossip spreads a rumour by letting every node that knows it pass it on to a few neighbours each round. The reach grows quickly at first and then fills in the rest, so the number of rounds grows slowly with the size of the network. With random neighbours, a rumour reaches all N nodes in O(log N) rounds with high probability. Real gossip picks neighbours at random. This lab uses a fixed rule instead: each node walks its sorted neighbour list in turn, so every run is the same and you can count the rounds by hand.',
    complexity: [['Rounds', 'about O(log nodes) with random neighbours; this lab\'s fixed order can take up to (nodes - 1) × (max degree + 1) rounds'], ['Messages per round', 'at most fanout per informed node'], ['Space', 'O(nodes)'], ['Simplified here', 'deterministic neighbour order, synchronous rounds, no message loss']],
    legend: { active: 'passes the rumour', hit: 'learns it now', miss: 'already knew it', visited: 'knows it' },
    code: ['the rumour starts at the start node (round 0)', 'each round, every node that knows it:', '  contacts its next fanout neighbours in sorted order', '  a neighbour that does not know it learns it this round', '  a neighbour that already knows it does nothing new', 'repeat until every reachable node knows it', 'done: the number of rounds, and the round each node learned it'],
    inputs: [
      { key: 'edges', label: 'Edges (A-B, comma separated)', type: 'edges', default: 'A-B, A-C, B-D, C-D, C-E, D-F, E-G, F-G', max: 20 },
      { key: 'start', label: 'Start node', type: 'text', default: 'A', max: 8 },
      { key: 'fanout', label: 'Neighbours contacted per round', type: 'int', default: '1', lo: 1, hi: 3 },
    ],
    presets: [
      { label: 'Star with fanout 2', values: { edges: 'H-A, H-B, H-C, H-D', start: 'H', fanout: '2' } },
      { label: 'Two separate parts', values: { edges: 'A-B, C-D', start: 'A', fanout: '1' } },
    ],
    run({ edges, start, fanout }) {
      const frames = [];
      const nodes = [...new Set(edges.flatMap(([u, v]) => [u, v]))].sort();
      const nb = {};
      nodes.forEach((n) => { nb[n] = []; });
      edges.forEach(([u, v]) => { nb[u].push(v); if (u !== v) nb[v].push(u); });
      nodes.forEach((n) => { nb[n] = [...new Set(nb[n])].sort(); });
      const edgesOut = edges.map(([u, v]) => [u, v, 1]);
      const inf = {};
      const gview = (hl, ek) => {
        const nodeHl = {}, nodeLabel = {};
        Object.keys(inf).forEach((n) => { nodeHl[n] = 'visited'; nodeLabel[n] = 'round ' + inf[n]; });
        return { view: 'graph', weighted: false, nodes: nodes.map((id) => ({ id })), edges: edgesOut, nodeHl: Object.assign(nodeHl, hl || {}), nodeLabel, edgeHl: ek ? { [ek]: 'path' } : {} };
      };
      const put = (line, note, hl, ek) => frames.push(Object.assign({ line, note }, gview(hl, ek)));
      if (!nodes.includes(start)) {
        put(0, `Start node "${start}" is not in the graph, so there is no answer.`, {});
        put(6, 'Stopped: no answer.', {});
        return { frames, result: null };
      }
      inf[start] = 0;
      const reach = new Set([start]), queue = [start];
      while (queue.length) { const u = queue.shift(); nb[u].forEach((v) => { if (!reach.has(v)) { reach.add(v); queue.push(v); } }); }
      const ptr = {};
      nodes.forEach((n) => { ptr[n] = 0; });
      put(0, `The rumour starts at ${start} (round 0). Each round, every node that knows it contacts its next ${fanout} neighbour(s) in order.`, { [start]: 'active' });
      let round = 0;
      while ([...reach].some((x) => inf[x] === undefined) && round < 100) {
        round++;
        const senders = Object.keys(inf).filter((u) => inf[u] < round).sort();
        put(1, `Round ${round}: ${senders.length} node(s) that knew the rumour before this round pass it on.`, {});
        for (const u of senders) {
          const L = nb[u], deg = L.length;
          if (!deg) continue;
          const k = Math.min(fanout, deg);
          for (let j = 0; j < k; j++) {
            const v = L[(ptr[u] + j) % deg];
            if (inf[v] === undefined) {
              inf[v] = round;
              put(3, `${u} tells ${v}, which learns the rumour in round ${round}.`, { [u]: 'active', [v]: 'hit' }, H.ek(u, v, false));
            } else {
              const why = inf[v] === round ? 'learned it earlier in this round' : 'already knows it';
              put(4, `${u} tells ${v}, which ${why}.`, { [u]: 'active', [v]: 'miss' }, H.ek(u, v, false));
            }
          }
          ptr[u] = (ptr[u] + k) % deg;
        }
      }
      const informed = {};
      [...reach].sort().forEach((n) => { informed[n] = inf[n]; });
      const unreached = nodes.filter((n) => !reach.has(n));
      put(6, `Done after ${round} round(s): every node that can be reached knows the rumour.`, {});
      return { frames, result: { rounds: round, informed_round: informed, unreached } };
    },
    gen(r) {
      const L = 'ABCDEF', n = 2 + Math.floor(r() * 5), e = [];
      for (let i = 1; i < n; i++) e.push([L[i], L[Math.floor(r() * i)], 1]);
      if (r() < 0.5) { const a = Math.floor(r() * n); const b = Math.floor(r() * n); if (a !== b) e.push([L[a], L[b], 1]); }
      return { edges: e, start: e[0][0], fanout: 1 + Math.floor(r() * 2) };
    },
    tests: [
      { input: { edges: [['A', 'B', 1]], start: 'A', fanout: 1 }, expect: { rounds: 1, informed_round: { A: 0, B: 1 }, unreached: [] } },
      { input: { edges: [['A', 'B', 1], ['C', 'D', 1]], start: 'A', fanout: 1 }, expect: { rounds: 1, informed_round: { A: 0, B: 1 }, unreached: ['C', 'D'] } },
      { input: { edges: [['A', 'B', 1], ['B', 'C', 1]], start: 'A', fanout: 1 }, expect: { rounds: 3, informed_round: { A: 0, B: 1, C: 3 }, unreached: [] } },
      { input: { edges: [['A', 'B', 1]], start: 'Z', fanout: 1 }, expect: null },
      { input: { edges: [], start: 'A', fanout: 1 }, expect: null },
    ],
  });

  /* ---------- timeline: heartbeats and timeout failure detection ---------- */
  A.add({
    id: 'heartbeat-failure-detector', name: 'Heartbeats and timeout failure detection', domain: 'swe', skill: 'swe.design', view: 'gantt', family: 'Gossip and failure detection',
    summary: 'Each node sends a heartbeat on a fixed schedule. The monitor records when it last heard from each node. When a node has been silent for longer than the timeout, the monitor suspects it. A suspicion can be wrong, because a slow or briefly cut-off node looks dead. A short timeout finds crashes fast but raises false alarms; a long one is calm but slow. This lab has no network delay, so only the schedule, the timeout and the crash time matter.',
    complexity: [['Messages', 'one heartbeat per node per interval'], ['Detection delay', 'about timeout after the last heartbeat'], ['Space', 'O(nodes)'], ['Simplified here', 'instant delivery, crash-stop nodes only']],
    legend: { done: 'trusted (heard recently)', miss: 'suspected (silent too long)' },
    code: ['the monitor sets every last-heard time to 0', 'each tick, every alive node sends a heartbeat on its schedule', 'a heartbeat arrives: record its time, mark the node trusted', 'if now - last-heard > timeout: mark the node suspected', 'otherwise time passes', 'done: suspected nodes are the ones that went quiet'],
    inputs: [
      { key: 'interval', label: 'Heartbeat every (ticks)', type: 'int', default: '2', lo: 1, hi: 5 },
      { key: 'timeout', label: 'Timeout (ticks)', type: 'int', default: '5', lo: 1, hi: 20 },
      { key: 'crash', label: 'Crashes, as X@tick (for example B@7; blank for none)', type: 'text', default: 'B@7', max: 30 },
      { key: 'ticks', label: 'Ticks to run', type: 'int', default: '16', lo: 0, hi: 40 },
    ],
    presets: [
      { label: 'Timeout too short: false alarms', values: { interval: '3', timeout: '1', crash: '', ticks: '6' } },
      { label: 'Two nodes crash', values: { interval: '1', timeout: '3', crash: 'A@4 C@10', ticks: '14' } },
    ],
    run({ interval, timeout, crash, ticks }) {
      const NODES = ['A', 'B', 'C'], crashAt = {}, frames = [];
      for (const t of toks(crash)) {
        const m = /^([ABC])@(\d+)$/.exec(t);
        if (!m || crashAt[m[1]] !== undefined) {
          frames.push({ line: 0, note: `"${t}" is not a crash. Write X@tick, with X one of A, B, C, each at most once.`, ...T(['Node', 'Last heard', 'Status'], [], {}) });
          frames.push({ line: 5, note: 'Stopped: no answer.', ...T(['Node', 'Last heard', 'Status'], [], {}) });
          return { frames, result: null };
        }
        crashAt[m[1]] = +m[2];
      }
      const sends = (x, t) => t % interval === 0 && (crashAt[x] === undefined || t < crashAt[x]);
      const last = { A: 0, B: 0, C: 0 }, status = { A: 'trusted', B: 'trusted', C: 'trusted' };
      const firstSuspect = {}, seg = { A: [], B: [], C: [] };
      const segCopy = (x) => seg[x].map((s) => ({ ...s }));
      for (let t = 0; t <= ticks; t++) {
        const arrivals = NODES.filter((x) => sends(x, t));
        arrivals.forEach((x) => { last[x] = t; });
        const newly = [];
        NODES.forEach((x) => {
          const prev = status[x];
          const st = t - last[x] > timeout ? 'suspected' : 'trusted';
          if (st === 'suspected' && firstSuspect[x] === undefined) firstSuspect[x] = t;
          if (st === 'suspected' && prev !== 'suspected') newly.push(x);
          status[x] = st;
          const s = seg[x], tail = s[s.length - 1];
          if (tail && tail.label === st && tail.end === t) tail.end = t + 1;
          else s.push({ start: t, end: t + 1, label: st, kind: st === 'trusted' ? 'done' : 'miss' });
        });
        const note = newly.length
          ? `${newly.join(', ')} has been silent for more than ${timeout} tick(s), so the monitor suspects it.`
          : arrivals.length ? `Heartbeats arrive from ${arrivals.join(', ')} at tick ${t}, so their last-heard time is ${t}.`
          : 'No heartbeat arrives this tick. Quiet times grow by one.';
        const also = NODES.map((x) => ({ view: 'gantt', title: 'Node ' + x, segments: segCopy(x), end: ticks + 1, now: t + 1 }));
        frames.push({
          line: newly.length ? 3 : arrivals.length ? 2 : 4, note,
          ...T(['Node', 'Last heard', 'Status'], NODES.map((x) => [x, last[x], status[x]]), {}),
          also, vars: { tick: t },
        });
      }
      frames.push({ line: 5, note: 'Done. A node is suspected only when its quiet time passed the timeout.', ...T(['Node', 'Last heard', 'Status'], NODES.map((x) => [x, last[x], status[x]]), {}), also: NODES.map((x) => ({ view: 'gantt', title: 'Node ' + x, segments: segCopy(x), end: ticks + 1, now: ticks + 1 })) });
      const final = {};
      NODES.forEach((x) => { final[x] = status[x]; });
      return { frames, result: { first_suspect: firstSuspect, final } };
    },
    gen(r) {
      const L = ['A', 'B', 'C'], parts = [];
      for (const x of L) if (r() < 0.4) parts.push(x + '@' + Math.floor(r() * 13));
      return { interval: 1 + Math.floor(r() * 4), timeout: 1 + Math.floor(r() * 6), crash: parts.join(' '), ticks: Math.floor(r() * 15) };
    },
    tests: [
      { input: { interval: 2, timeout: 5, crash: '', ticks: 10 }, expect: { first_suspect: {}, final: { A: 'trusted', B: 'trusted', C: 'trusted' } } },
      { input: { interval: 1, timeout: 2, crash: 'B@3', ticks: 8 }, expect: { first_suspect: { B: 5 }, final: { A: 'trusted', B: 'suspected', C: 'trusted' } } },
      { input: { interval: 2, timeout: 2, crash: 'A@0 B@0 C@0', ticks: 6 }, expect: { first_suspect: { A: 3, B: 3, C: 3 }, final: { A: 'suspected', B: 'suspected', C: 'suspected' } } },
      { input: { interval: 3, timeout: 1, crash: '', ticks: 6 }, expect: { first_suspect: { A: 2, B: 2, C: 2 }, final: { A: 'trusted', B: 'trusted', C: 'trusted' } } },
      { input: { interval: 2, timeout: 5, crash: '', ticks: 0 }, expect: { first_suspect: {}, final: { A: 'trusted', B: 'trusted', C: 'trusted' } } },
    ],
  });

  /* ---------- table: time-ordered unique IDs ---------- */
  A.add({
    id: 'time-ordered-id', name: 'Time-ordered unique IDs (timestamp, machine, sequence)', domain: 'swe', skill: 'swe.design', view: 'table', family: 'Identifiers',
    summary: 'Make IDs that are unique without asking a central server, and that grow with time on each machine. An ID packs a time, a machine number and a per-millisecond sequence, so two machines with different numbers never produce the same ID. Each machine remembers its last time and sequence. This lab uses a 2-bit machine field and a 2-bit sequence, waits for the next millisecond when a sequence runs out, and refuses a clock that moves backward, because that could repeat an ID.',
    complexity: [['Time per ID', 'O(1)'], ['Space', 'O(1) per machine'], ['Order', 'IDs from one machine grow with time'], ['Simplified here', 'small fields, time counted from 0, no real clock, so clock skew between machines is not modelled']],
    legend: { write: 'new ID' },
    code: ['each machine remembers its last time and its sequence', 'for each request (time t, machine m):', '  if t < last time: refuse (the clock went backward)', '  if t > last time: sequence = 0, last time = t', '  if t = last time: sequence += 1; if it overflows, wait: t = last + 1, sequence = 0', '  id = t × 16 + m × 4 + sequence', 'done: the list of IDs'],
    inputs: [{ key: 'requests', label: 'Requests as time:machine (machine 0 to 3)', type: 'text', default: '5:0 5:0 5:0 5:0 5:0 6:1 6:1 4:2', max: 60 }],
    presets: [
      { label: 'Burst in one millisecond', values: { requests: '7:3 7:3 7:3 7:3 7:3' } },
      { label: 'Two machines, earlier time on the second', values: { requests: '3:0 3:1 2:2' } },
      { label: 'Clock goes backward (no answer)', values: { requests: '5:0 4:0' } },
    ],
    run({ requests }) {
      const frames = [], last = [-1, -1, -1, -1], seq = [0, 0, 0, 0], ids = [], rows = [];
      const cols = ['#', 'Time (ms)', 'Machine', 'Sequence', 'ID'];
      const snap = (line, note, hl) => frames.push({ line, note, ...T(cols, rows.map((r) => r.slice()), hl) });
      snap(0, 'Each machine starts with no ID issued yet.');
      const list = toks(requests);
      for (let i = 0; i < list.length; i++) {
        const m = /^(\d+):([0-3])$/.exec(list[i]);
        if (!m) {
          snap(2, `"${list[i]}" is not a request. Write time:machine, for example 5:0.`);
          snap(6, 'Stopped: no answer.');
          return { frames, result: null };
        }
        const t = +m[1], mc = +m[2];
        if (t < last[mc]) {
          snap(2, `Request ${i + 1} asks for time ${t}, but machine ${mc} already used ${last[mc]}. The clock went backward, so the request is refused.`);
          snap(6, 'Stopped: no answer.');
          return { frames, result: null };
        }
        let ts = t, note;
        if (t > last[mc]) { seq[mc] = 0; last[mc] = t; note = `Machine ${mc} sees a new millisecond ${t}: sequence restarts at 0.`; }
        else if (seq[mc] + 1 <= 3) { seq[mc] += 1; note = `Same millisecond ${t} on machine ${mc}: sequence goes up to ${seq[mc]}.`; }
        else { ts = last[mc] + 1; seq[mc] = 0; last[mc] = ts; note = `The 4 sequence slots for millisecond ${t} are used up, so machine ${mc} waits for the next millisecond ${ts}.`; }
        const id = ts * 16 + mc * 4 + seq[mc];
        ids.push(id);
        rows.push([i + 1, ts, mc, seq[mc], id]);
        snap(5, `${note} ID = ${ts} × 16 + ${mc} × 4 + ${seq[mc]} = ${id}.`, { [`${rows.length - 1},4`]: 'write' });
      }
      snap(6, `Done. ${ids.length} ID(s) issued. Each machine's IDs grow with time.`);
      return { frames, result: { ids } };
    },
    gen(r) {
      const k = Math.floor(r() * 9), out = [];
      let t = Math.floor(r() * 3);
      for (let i = 0; i < k; i++) { if (r() < 0.5) t += 1; out.push(t + ':' + Math.floor(r() * 4)); }
      return { requests: out.join(' ') };
    },
    tests: [
      { input: { requests: '' }, expect: { ids: [] } },
      { input: { requests: '0:0' }, expect: { ids: [0] } },
      { input: { requests: '5:0 4:0' }, expect: null },
      { input: { requests: '5:0 5:1 5:0' }, expect: { ids: [80, 84, 81] } },
      { input: { requests: '1:0 1:0 1:0 1:0 1:0' }, expect: { ids: [16, 17, 18, 19, 32] } },
    ],
  });

  /* ---------- table: rendezvous hashing ---------- */
  function rdvOwner(list, key) {
    let best = null, bw = -1;
    for (const n of list) {
      const w = hash32(n + '|' + key);
      if (w > bw || (w === bw && n < best)) { best = n; bw = w; }
    }
    return best;
  }
  A.add({
    id: 'rendezvous-hashing', name: 'Rendezvous (highest random weight) hashing', domain: 'swe', skill: 'swe.design', view: 'table', family: 'Partitioning',
    summary: 'Give every key to the node with the highest score, where the score is a hash of the node name together with the key. Any client computes the same owner with no shared table. When a node leaves, only the keys it owned move, because the other scores do not change. The lab hash is FNV-1a 32 bits followed by a 32-bit finaliser, so every run gives the same numbers.',
    complexity: [['Time per lookup', 'O(number of nodes)'], ['Space', 'O(1) beyond the node list'], ['Moves on removal', 'only keys owned by the removed node'], ['Simplified here', 'one fixed hash, ties go to the smaller name']],
    legend: { done: 'highest score (owner)', final: 'owner' },
    code: ['for each key, score every node: hash(node + "|" + key)', 'owner = node with the highest score (ties: smaller name)', 'remove a node: the other scores do not change', 'only keys whose owner was removed have to move', 'done: owner before and after the change'],
    inputs: [
      { key: 'nodes', label: 'Nodes (space separated)', type: 'text', default: 'A B C D', max: 40 },
      { key: 'keys', label: 'Keys (space separated)', type: 'text', default: 'user1 user2 user3 user4 user5 user6', max: 80 },
      { key: 'remove', label: 'Node to remove (blank for none)', type: 'text', default: 'B', max: 4 },
    ],
    presets: [
      { label: 'Two nodes, three keys', values: { nodes: 'A B', keys: 'k1 k2 k3', remove: '' } },
      { label: 'Remove node A from three', values: { nodes: 'A B C', keys: 'k1 k2 k3 k4', remove: 'A' } },
      { label: 'Single node (no answer when it is removed)', values: { nodes: 'A', keys: 'k1', remove: 'A' } },
    ],
    run({ nodes, keys, remove }) {
      const frames = [];
      const N = namesOf(nodes), K = namesOf(keys), R = toks(remove);
      if (!N || !N.length || !K || R.length > 1 || (R.length && (!N.includes(R[0]) || N.length < 2))) {
        frames.push({ line: 0, note: 'The node list, key list or removal is not valid. Names use letters and digits only, and keys must be unique. Removal needs a listed node and at least one node left.', ...T(['Key'], [], {}) });
        frames.push({ line: 4, note: 'Stopped: no answer.', ...T(['Key'], [], {}) });
        return { frames, result: null };
      }
      const cols = ['Key', ...N, 'Owner'], rows = [], owners = {};
      const snap = (line, note, hl) => frames.push({ line, note, ...T(cols, rows.map((r) => r.slice()), hl) });
      snap(0, `Each key gets one score per node. The highest score owns the key.`);
      K.forEach((k) => {
        const o = rdvOwner(N, k);
        owners[k] = o;
        rows.push([k, ...N.map((n) => hash32(n + '|' + k)), o]);
        snap(1, `${k}: highest score belongs to ${o}.`, { [`${rows.length - 1},${1 + N.indexOf(o)}`]: 'done', [`${rows.length - 1},${N.length + 1}`]: 'final' });
      });
      let after = null, moved = [];
      if (R.length) {
        const rest = N.filter((n) => n !== R[0]);
        after = {};
        snap(2, `Remove ${R[0]}. The other nodes keep their scores, so only keys owned by ${R[0]} can change owner.`);
        const rows2 = [];
        K.forEach((k) => {
          after[k] = rdvOwner(rest, k);
          const mv = owners[k] !== after[k];
          if (mv) moved.push(k);
          rows2.push([k, owners[k], after[k], mv ? 'moves' : 'stays']);
          frames.push({ line: 3, note: mv ? `${k} moves from ${owners[k]} to ${after[k]}.` : `${k} stays with ${owners[k]}.`, ...T(['Key', 'Owner before', 'Owner after', 'Change'], rows2.map((r) => r.slice()), Object.fromEntries(rows2.map((r, i) => [r[3] === 'moves' ? `${i},3` : `${i},0`, r[3] === 'moves' ? 'swap' : 'done']))) });
        });
      }
      frames.push({ line: 4, note: R.length ? `Done. ${moved.length} key(s) moved, all of them from ${R[0]}.` : 'Done. Each key has one owner.', ...T(cols, rows.map((r) => r.slice()), {}) });
      return { frames, result: { owners, after, moved } };
    },
    gen(r) {
      const L = 'ABCDE', pool = L.split('').filter(() => true);
      const nn = 1 + Math.floor(r() * 4), nodes = [];
      while (nodes.length < nn) { const c = pool[Math.floor(r() * 5)]; if (!nodes.includes(c)) nodes.push(c); }
      const kk = Math.floor(r() * 6), keys = [];
      for (let i = 0; i < kk; i++) keys.push('k' + (i + 1));
      const remove = nodes.length >= 2 && r() < 0.6 ? nodes[Math.floor(r() * nodes.length)] : '';
      return { nodes: nodes.join(' '), keys: keys.join(' '), remove };
    },
    tests: [
      { input: { nodes: 'A', keys: 'k1', remove: '' }, expect: { owners: { k1: 'A' }, after: null, moved: [] } },
      { input: { nodes: 'A B', keys: '', remove: '' }, expect: { owners: {}, after: null, moved: [] } },
      { input: { nodes: 'A', keys: 'k1', remove: 'A' }, expect: null },
      { input: { nodes: 'A B', keys: 'k1 k1', remove: '' }, expect: null },
      { input: { nodes: 'A B', keys: 'k1 k2 k3', remove: '' }, expect: { owners: { k1: 'A', k2: 'B', k3: 'B' }, after: null, moved: [] } },
      { input: { nodes: 'A B C', keys: 'k1 k2 k3 k4', remove: 'A' }, expect: { owners: { k1: 'A', k2: 'B', k3: 'B', k4: 'A' }, after: { k1: 'C', k2: 'B', k3: 'B', k4: 'B' }, moved: ['k1', 'k4'] } },
    ],
  });

  /* ---------- table: consistent hashing with virtual nodes ---------- */
  function ringOwner(pts, key) {
    const h = hash32(key);
    const c = pts.find((p) => p.pos >= h);
    return (c || pts[0]).node;
  }
  A.add({
    id: 'consistent-hash-vnodes', name: 'Consistent hashing with virtual nodes and key movement', domain: 'swe', skill: 'swe.design', view: 'table', family: 'Partitioning',
    summary: 'Place each node on a circle of hash positions, with several virtual points per node so the load spreads evenly. A key belongs to the first point at or after its own position, going clockwise, and wraps around past the end. Removing a node deletes only its points, so only the keys that pointed at them move. About 1/N of the keys move when one of N nodes joins or leaves. Adding a node takes a share of keys from its neighbours on the circle, not from every node.',
    complexity: [['Time per lookup', 'O(log points) with a sorted ring; the lab scans, O(points)'], ['Space', 'O(nodes × virtual nodes)'], ['Moves on removal', 'only keys owned by the removed node'], ['Simplified here', 'one fixed hash, points sorted by position, node name, index']],
    legend: { done: 'owner point', final: 'owner' },
    code: ['for each node and each virtual index i: position = hash(node + "#" + i)', 'sort the points by position (ties: node name, then index)', 'for each key: position = hash(key)', '  owner = first point with position >= key position', '  if none: wrap around to the first point', 'remove a node: delete its points, then recompute owners', 'done: owners before and after the change'],
    inputs: [
      { key: 'nodes', label: 'Nodes (space separated)', type: 'text', default: 'A B C', max: 40 },
      { key: 'vnodes', label: 'Virtual points per node', type: 'int', default: '2', lo: 1, hi: 4 },
      { key: 'keys', label: 'Keys (space separated)', type: 'text', default: 'k1 k2 k3 k4 k5 k6 k7 k8', max: 80 },
      { key: 'remove', label: 'Node to remove (blank for none)', type: 'text', default: 'B', max: 4 },
    ],
    presets: [
      { label: 'One point per node', values: { nodes: 'A B C', vnodes: '1', keys: 'k1 k2 k3', remove: '' } },
      { label: 'Remove a node after adding more points', values: { nodes: 'A B C D', vnodes: '3', keys: 'k1 k2 k3 k4 k5 k6', remove: 'C' } },
      { label: 'Removing the only node (no answer)', values: { nodes: 'A', vnodes: '1', keys: 'k1', remove: 'A' } },
    ],
    run({ nodes, vnodes, keys, remove }) {
      const frames = [];
      const N = namesOf(nodes), K = namesOf(keys), R = toks(remove);
      if (!N || !N.length || !K || R.length > 1 || (R.length && (!N.includes(R[0]) || N.length < 2))) {
        frames.push({ line: 0, note: 'The node list, key list or removal is not valid. Names use letters and digits, keys must be unique, and removal needs a listed node with at least one node left.', ...T(['Point', 'Node', 'Position'], [], {}) });
        frames.push({ line: 5, note: 'Stopped: no answer.', ...T(['Point', 'Node', 'Position'], [], {}) });
        return { frames, result: null };
      }
      const build = (list) => {
        const pts = [];
        list.forEach((node) => { for (let i = 0; i < vnodes; i++) pts.push({ pos: hash32(node + '#' + i), node, label: node + '#' + i }); });
        return pts.sort((a, b) => a.pos - b.pos || (a.node < b.node ? -1 : a.node > b.node ? 1 : a.label < b.label ? -1 : 1));
      };
      const ring = build(N), rrows = [];
      const pcols = ['Point', 'Node', 'Position'];
      ring.forEach((p, i) => {
        rrows.push([p.label, p.node, p.pos]);
        frames.push({ line: 1, note: `Add point ${p.label} at position ${p.pos}.`, ...T(pcols, rrows.map((r) => r.slice()), { [`${i},2`]: 'write' }) });
      });
      const owners = {}, krows = [], kcols = ['Key', 'Position', 'Owner point', 'Owner'];
      K.forEach((k) => {
        const h = hash32(k), o = ringOwner(ring, k);
        owners[k] = o;
        krows.push([k, h, ring.find((p) => p.node === o && p.pos >= h)?.label || ring[0].label, o]);
        frames.push({ line: 3, note: `${k} at position ${h} belongs to the first point clockwise, owned by ${o}.`, ...T(kcols, krows.map((r) => r.slice()), { [`${krows.length - 1},3`]: 'final' }) });
      });
      let after = null, moved = [];
      if (R.length) {
        const rest = N.filter((n) => n !== R[0]), rring = build(rest);
        after = {};
        const mrows = [];
        frames.push({ line: 5, note: `Remove ${R[0]}: its points disappear. Keys owned by other nodes keep their owner.`, ...T(['Key', 'Owner before', 'Owner after', 'Change'], [], {}) });
        K.forEach((k) => {
          after[k] = ringOwner(rring, k);
          const mv = owners[k] !== after[k];
          if (mv) moved.push(k);
          mrows.push([k, owners[k], after[k], mv ? 'moves' : 'stays']);
          frames.push({ line: 5, note: mv ? `${k} moves from ${owners[k]} to ${after[k]}.` : `${k} stays with ${owners[k]}.`, ...T(['Key', 'Owner before', 'Owner after', 'Change'], mrows.map((r) => r.slice()), Object.fromEntries(mrows.map((r, i) => [r[3] === 'moves' ? `${i},3` : `${i},0`, r[3] === 'moves' ? 'swap' : 'done']))) });
        });
      }
      frames.push({ line: 6, note: R.length ? `Done. ${moved.length} key(s) moved, all from ${R[0]}.` : 'Done. Each key has one owner on the ring.', ...T(kcols, krows.map((r) => r.slice()), {}) });
      return { frames, result: { owners, after, moved } };
    },
    gen(r) {
      const pool = 'ABCDE'.split(''), nn = 1 + Math.floor(r() * 4), nodes = [];
      while (nodes.length < nn) { const c = pool[Math.floor(r() * 5)]; if (!nodes.includes(c)) nodes.push(c); }
      const kk = Math.floor(r() * 6), keys = [];
      for (let i = 0; i < kk; i++) keys.push('k' + (i + 1));
      const remove = nodes.length >= 2 && r() < 0.6 ? nodes[Math.floor(r() * nodes.length)] : '';
      return { nodes: nodes.join(' '), vnodes: 1 + Math.floor(r() * 3), keys: keys.join(' '), remove };
    },
    tests: [
      { input: { nodes: 'A', vnodes: 1, keys: 'k1', remove: '' }, expect: { owners: { k1: 'A' }, after: null, moved: [] } },
      { input: { nodes: 'A B', vnodes: 1, keys: '', remove: '' }, expect: { owners: {}, after: null, moved: [] } },
      { input: { nodes: 'A', vnodes: 1, keys: 'k1', remove: 'A' }, expect: null },
      { input: { nodes: 'A B', vnodes: 1, keys: 'k1 k3', remove: '' }, expect: { owners: { k1: 'B', k3: 'A' }, after: null, moved: [] } },
    ],
  });

  /* ---------- table: sliding window log and counter limiters ---------- */
  A.add({
    id: 'sliding-window-limiter', name: 'Sliding window log and counter rate limiters', domain: 'swe', skill: 'swe.design', view: 'table', family: 'Rate limiting',
    summary: 'A rate limiter allows at most a set number of requests in any span of time. The sliding window log stores the time of each accepted request and counts the ones inside the last window, which is exact but uses memory per request. The sliding window counter keeps two fixed-window counts and weighs the previous one by how much of its window is still in view, which is cheap and approximate. Use the method input to switch between them and compare the decisions.',
    complexity: [['Log: time per request', 'O(accepted requests in the window)'], ['Log: space', 'O(limit)'], ['Counter: time per request', 'O(1)'], ['Counter: space', 'O(1)']],
    legend: { hit: 'accepted', miss: 'rejected', active: 'this request' },
    code: ['keep the accepted times (log) or two window counts (counter)', 'for each request at time t:', '  log: drop logged times with t - time >= window; count the rest', '  counter: total = current × W + previous × (W - (t mod W)), compare with limit × W', '  if below the limit: accept and remember it', '  otherwise reject it and remember nothing', 'done: the decision for each request'],
    inputs: [
      { key: 'method', label: 'Method', type: 'choice', options: [['log', 'Sliding window log'], ['counter', 'Sliding window counter']], default: 'log' },
      { key: 'limit', label: 'Requests allowed per window', type: 'int', default: '3', lo: 1, hi: 5 },
      { key: 'window', label: 'Window length (time units)', type: 'int', default: '10', lo: 1, hi: 20 },
      { key: 'times', label: 'Request times (non-decreasing)', type: 'numbers', default: '0 1 2 3 9 10 11 12 20', max: 12, int: true, lo: 0, hi: 60 },
    ],
    presets: [
      { label: 'Log: exact count in the last window', values: { method: 'log', limit: '3', window: '10', times: '0 1 2 3 9 10 11 12 20' } },
      { label: 'Counter: same times, approximate', values: { method: 'counter', limit: '3', window: '10', times: '0 1 2 3 9 10 11 12 20' } },
      { label: 'Times go backward (no answer)', values: { method: 'log', limit: '2', window: '10', times: '5 3' } },
    ],
    run({ method, limit, window, times }) {
      const W = window, L = limit, frames = [], allowed = [];
      for (let i = 1; i < times.length; i++) if (times[i] < times[i - 1]) {
        frames.push({ line: 1, note: 'The times must not go backward. This input has no answer.', ...T(['#', 'Time'], [], {}) });
        frames.push({ line: 6, note: 'Stopped: no answer.', ...T(['#', 'Time'], [], {}) });
        return { frames, result: null };
      }
      const logged = [];
      let prev = 0, cur = 0, curW = -1;
      const cols = method === 'log' ? ['#', 'Time', 'Accepted times kept', 'Count in window', 'Decision'] : ['#', 'Time', 'Window', 'Previous count', 'Current count', 'Weighted total (×W)', 'Decision'];
      const rows = [];
      frames.push({ line: 0, note: `Limit ${L} request(s) per window of ${W}. ${method === 'log' ? 'The log keeps each accepted time.' : 'Two window counts are kept.'}`, ...T(cols, [], {}) });
      times.forEach((t, i) => {
        let row, decide, note, line;
        if (method === 'log') {
          const kept = logged.filter((x) => t - x < W);
          decide = kept.length < L;
          row = [i + 1, t, kept.join(' ') || '(none)', kept.length, decide ? 'accepted' : 'rejected'];
          note = `At time ${t}, ${kept.length} accepted time(s) are inside the last ${W}. ${decide ? 'That is below the limit, so accept.' : 'That reaches the limit, so reject.'}`;
          if (decide) logged.push(t);
          line = 2;
        } else {
          const w = Math.floor(t / W), r = t - w * W;
          if (w !== curW) { prev = w === curW + 1 ? cur : 0; cur = 0; curW = w; }
          const total = cur * W + prev * (W - r);
          decide = total < L * W;
          row = [i + 1, t, w, prev, cur, total, decide ? 'accepted' : 'rejected'];
          note = `At time ${t}, the weighted total is ${total} out of ${L * W} (limit × W). ${decide ? 'Below the limit, so accept.' : 'Not below the limit, so reject.'}`;
          if (decide) cur += 1;
          line = 3;
        }
        rows.push(row);
        allowed.push(decide);
        frames.push({ line, note, ...T(cols, rows.map((x) => x.slice()), { [`${rows.length - 1},${cols.length - 1}`]: decide ? 'hit' : 'miss' }) });
      });
      frames.push({ line: 6, note: `Done. ${allowed.filter(Boolean).length} of ${allowed.length} request(s) accepted.`, ...T(cols, rows.map((x) => x.slice()), {}) });
      return { frames, result: allowed };
    },
    gen(r) {
      const k = Math.floor(r() * 11), times = [];
      let t = Math.floor(r() * 5);
      for (let i = 0; i < k; i++) { t += Math.floor(r() * 4); times.push(t); }
      return { method: r() < 0.5 ? 'log' : 'counter', limit: 1 + Math.floor(r() * 4), window: 1 + Math.floor(r() * 8), times };
    },
    tests: [
      { input: { method: 'log', limit: 2, window: 10, times: [0, 1, 2] }, expect: [true, true, false] },
      { input: { method: 'counter', limit: 2, window: 10, times: [0, 1, 2] }, expect: [true, true, false] },
      { input: { method: 'log', limit: 1, window: 5, times: [0, 5] }, expect: [true, true] },
      { input: { method: 'log', limit: 2, window: 10, times: [] }, expect: [] },
      { input: { method: 'log', limit: 2, window: 10, times: [5, 3] }, expect: null },
    ],
  });

  /* ---------- table: fixed window counter and its edge burst ---------- */
  A.add({
    id: 'fixed-window-limiter', name: 'Fixed window counter rate limiter and its edge burst', domain: 'swe', skill: 'swe.design', view: 'table', family: 'Rate limiting',
    summary: 'Cut time into fixed windows, such as each 10 seconds, and allow a set number of requests in each one. A counter starts at zero when a window begins and is simple to store. Its flaw is the edge burst: a client can use the full allowance at the end of one window and again at the start of the next, so twice the limit can pass in a short span. The lab reports the largest number of accepted requests inside any span of one window length to show this.',
    complexity: [['Time per request', 'O(1)'], ['Space', 'O(1) per client'], ['Weakness', 'up to about twice the limit across a window boundary']],
    legend: { hit: 'accepted', miss: 'rejected', active: 'window start' },
    code: ['windows start at 0, W, 2W, …', 'for a request at time t: its window = floor(t / W)', '  when a new window starts, its counter is 0', '  if the counter is below the limit: accept and add one', '  otherwise reject', 'burst: most accepted requests in any span of length W', 'done: the decisions and the largest burst'],
    inputs: [
      { key: 'limit', label: 'Requests allowed per window', type: 'int', default: '3', lo: 1, hi: 5 },
      { key: 'window', label: 'Window length (time units)', type: 'int', default: '10', lo: 1, hi: 20 },
      { key: 'times', label: 'Request times (non-decreasing)', type: 'numbers', default: '7 8 9 10 11 12 13', max: 12, int: true, lo: 0, hi: 60 },
    ],
    presets: [
      { label: 'Burst across the boundary', values: { limit: '3', window: '10', times: '8 9 10 11 12 13' } },
      { label: 'One allowed per window', values: { limit: '1', window: '5', times: '0 4 5' } },
      { label: 'Times go backward (no answer)', values: { limit: '2', window: '10', times: '5 3' } },
    ],
    run({ limit, window, times }) {
      const W = window, L = limit, frames = [], allowed = [];
      for (let i = 1; i < times.length; i++) if (times[i] < times[i - 1]) {
        frames.push({ line: 1, note: 'The times must not go backward. This input has no answer.', ...T(['#', 'Time'], [], {}) });
        frames.push({ line: 6, note: 'Stopped: no answer.', ...T(['#', 'Time'], [], {}) });
        return { frames, result: null };
      }
      const cols = ['#', 'Time', 'Window', 'Count before', 'Decision'], rows = [];
      let curW = null, count = 0;
      frames.push({ line: 0, note: `Windows are ${W} long and each allows ${L} request(s).`, ...T(cols, [], {}) });
      times.forEach((t, i) => {
        const w = Math.floor(t / W);
        if (w !== curW) {
          curW = w; count = 0;
          frames.push({ line: 1, note: `Window ${w} starts at time ${w * W}. Its counter is 0.`, ...T(cols, rows.map((x) => x.slice()), {}) });
        }
        const before = count, decide = before < L;
        if (decide) count += 1;
        rows.push([i + 1, t, w, before, decide ? 'accepted' : 'rejected']);
        allowed.push(decide);
        frames.push({ line: decide ? 2 : 3, note: `Time ${t} is in window ${w}, which has ${before} so far. ${decide ? 'Accept.' : 'At the limit, reject.'}`, ...T(cols, rows.map((x) => x.slice()), { [`${rows.length - 1},4`]: decide ? 'hit' : 'miss' }) });
      });
      let maxBurst = 0;
      allowed.forEach((ok, i) => {
        if (!ok) return;
        const s = times[i];
        const c = allowed.reduce((acc, a, j) => acc + (a && times[j] >= s && times[j] < s + W ? 1 : 0), 0);
        if (c > maxBurst) maxBurst = c;
      });
      frames.push({ line: 5, note: `Largest burst: ${maxBurst} accepted request(s) inside one span of length ${W}, while the limit is ${L}.`, ...T(cols, rows.map((x) => x.slice()), {}) });
      frames.push({ line: 6, note: 'Done. Compare this burst with the limit to see the edge problem.', ...T(cols, rows.map((x) => x.slice()), {}) });
      return { frames, result: { allowed, max_burst: maxBurst } };
    },
    gen(r) {
      const k = Math.floor(r() * 11), times = [];
      let t = Math.floor(r() * 6);
      for (let i = 0; i < k; i++) { t += Math.floor(r() * 4); times.push(t); }
      return { limit: 1 + Math.floor(r() * 4), window: 1 + Math.floor(r() * 8), times };
    },
    tests: [
      { input: { limit: 3, window: 10, times: [8, 9, 10, 11, 12, 13] }, expect: { allowed: [true, true, true, true, true, false], max_burst: 5 } },
      { input: { limit: 1, window: 5, times: [0, 4, 5] }, expect: { allowed: [true, false, true], max_burst: 1 } },
      { input: { limit: 2, window: 10, times: [] }, expect: { allowed: [], max_burst: 0 } },
      { input: { limit: 2, window: 10, times: [5, 3] }, expect: null },
      { input: { limit: 1, window: 3, times: [4] }, expect: { allowed: [true], max_burst: 1 } },
    ],
  });

  /* ---------- table: circuit breaker states ---------- */
  A.add({
    id: 'circuit-breaker', name: 'Circuit breaker states: closed, open, half-open', domain: 'swe', skill: 'swe.design', view: 'table', family: 'Resilience',
    summary: 'A circuit breaker stops calls to a failing service so that failures do not pile up and slow everything down. It is closed while calls succeed. After enough consecutive failures it opens and rejects calls at once. Once the cooldown has passed, the next call is a trial in the half-open state: success closes the breaker again, and failure opens it again with a fresh cooldown. This lab uses the call times you type instead of a real clock.',
    complexity: [['Time per call', 'O(1)'], ['Space', 'O(1)'], ['Guarantee', 'after the threshold, calls are rejected until the cooldown passes and a trial call succeeds']],
    legend: { hit: 'call succeeded', miss: 'failed or rejected', active: 'trial call' },
    code: ['closed: calls go to the service; failures are counted', 'on each call at time t:', '  if open and t - opened_at >= cooldown: become half-open (this call is the trial)', '  if still open: reject the call at once', '  success: close and reset the failure count', '  failure in half-open: open again at t', '  failure when closed: count it; open at t when the count reaches the threshold', 'done: outcomes and the final state'],
    inputs: [
      { key: 'threshold', label: 'Failures before opening', type: 'int', default: '3', lo: 1, hi: 5 },
      { key: 'cooldown', label: 'Cooldown (time units)', type: 'int', default: '5', lo: 1, hi: 10 },
      { key: 'calls', label: 'Calls as time:ok or time:fail (non-decreasing times)', type: 'text', default: '1:ok 2:fail 3:fail 4:fail 5:fail 6:ok 12:ok 13:fail 14:fail 15:fail 22:ok', max: 90 },
    ],
    presets: [
      { label: 'Half-open trial fails and reopens', values: { threshold: '2', cooldown: '3', calls: '1:fail 2:fail 6:fail 7:ok' } },
      { label: 'Trial succeeds at once', values: { threshold: '1', cooldown: '1', calls: '1:fail 2:ok 3:ok' } },
      { label: 'Times go backward (no answer)', values: { threshold: '2', cooldown: '3', calls: '5:ok 3:ok' } },
    ],
    run({ threshold, cooldown, calls }) {
      const frames = [], calls_ = [];
      for (const t of toks(calls)) {
        const m = /^(\d+):(ok|fail)$/.exec(t);
        if (!m) { frames.push({ line: 0, note: `"${t}" is not a call. Write time:ok or time:fail.`, ...T(['#', 'Time'], [], {}) }); frames.push({ line: 6, note: 'Stopped: no answer.', ...T(['#', 'Time'], [], {}) }); return { frames, result: null }; }
        calls_.push({ t: +m[1], res: m[2] });
      }
      for (let i = 1; i < calls_.length; i++) if (calls_[i].t < calls_[i - 1].t) {
        frames.push({ line: 0, note: 'Call times must not go backward. This input has no answer.', ...T(['#', 'Time'], [], {}) });
        frames.push({ line: 6, note: 'Stopped: no answer.', ...T(['#', 'Time'], [], {}) });
        return { frames, result: null };
      }
      const cols = ['#', 'Time', 'State before', 'Call', 'Outcome', 'State after'], rows = [];
      let state = 'closed', fails = 0, openedAt = null;
      const outcomes = [];
      frames.push({ line: 0, note: `The breaker starts closed. It opens after ${threshold} failure(s) in a row and waits ${cooldown} time unit(s) before a trial.`, ...T(cols, [], {}) });
      calls_.forEach((c, i) => {
        const before = state;
        if (state === 'open' && c.t - openedAt >= cooldown) state = 'half-open';
        let outcome, line, note, hl;
        if (state === 'open') {
          outcome = 'rejected'; line = 3;
          note = `Call at ${c.t} is rejected at once: the breaker opened at ${openedAt} and the cooldown is not over.`;
          hl = 'miss';
        } else if (c.res === 'ok') {
          const wasTrial = state === 'half-open';
          state = 'closed'; fails = 0; outcome = 'ok'; line = 4; hl = 'hit';
          note = wasTrial ? `The trial call at ${c.t} succeeds, so the breaker closes.` : `Call at ${c.t} succeeds. The failure count resets.`;
        } else {
          outcome = 'fail'; line = state === 'half-open' ? 5 : 6; hl = 'miss';
          if (state === 'half-open') { state = 'open'; openedAt = c.t; note = `The trial call at ${c.t} fails, so the breaker opens again with a new cooldown.`; }
          else {
            fails += 1;
            if (fails >= threshold) { state = 'open'; openedAt = c.t; note = `Failure ${fails} of ${threshold} reaches the threshold, so the breaker opens at ${c.t}.`; }
            else note = `Call at ${c.t} fails. Failure ${fails} of ${threshold}.`;
          }
        }
        outcomes.push(outcome);
        rows.push([i + 1, c.t, before, `${c.t}:${c.res}`, outcome, state]);
        frames.push({ line, note, ...T(cols, rows.map((x) => x.slice()), { [`${rows.length - 1},4`]: hl }) });
      });
      frames.push({ line: 7, note: `Done. Final state: ${state}.`, ...T(cols, rows.map((x) => x.slice()), {}) });
      return { frames, result: { outcomes, final: state } };
    },
    gen(r) {
      const k = Math.floor(r() * 9), parts = [];
      let t = Math.floor(r() * 3);
      for (let i = 0; i < k; i++) { t += Math.floor(r() * 4); parts.push(t + ':' + (r() < 0.5 ? 'ok' : 'fail')); }
      return { threshold: 1 + Math.floor(r() * 3), cooldown: 1 + Math.floor(r() * 4), calls: parts.join(' ') };
    },
    tests: [
      { input: { threshold: 2, cooldown: 3, calls: '' }, expect: { outcomes: [], final: 'closed' } },
      { input: { threshold: 2, cooldown: 3, calls: '1:fail 2:fail 6:fail 7:ok' }, expect: { outcomes: ['fail', 'fail', 'fail', 'rejected'], final: 'open' } },
      { input: { threshold: 1, cooldown: 1, calls: '1:fail 2:ok 3:ok' }, expect: { outcomes: ['fail', 'ok', 'ok'], final: 'closed' } },
      { input: { threshold: 2, cooldown: 3, calls: '5:ok 3:ok' }, expect: null },
      { input: { threshold: 2, cooldown: 3, calls: '1:maybe' }, expect: null },
    ],
  });

  /* ---------- table: least connections and power of two choices ---------- */
  A.add({
    id: 'least-connections-lb', name: 'Least connections and power of two choices load balancing', domain: 'swe', skill: 'swe.design', view: 'table', family: 'Load balancing',
    summary: 'A load balancer picks a server for each new connection. Least connections picks the server with the fewest open connections, which copes well with uneven request lengths. Power of two choices samples two servers at random and picks the less loaded one, which gets most of the benefit while looking at only two servers. The lab replaces random sampling with a fixed pseudo-random sequence, so every run repeats exactly.',
    complexity: [['Least connections: time per pick', 'O(servers)'], ['Two choices: time per pick', 'O(1)'], ['Space', 'O(servers + open connections)'], ['Simplified here', 'fixed generator, ties go to the lower-numbered server']],
    legend: { done: 'chosen server' },
    code: ['every server starts with 0 open connections', 'for each event:', '  "+": pick a server (least: fewest open; two: sample two, keep the less loaded)', '  record the new connection on the chosen server', '  "-": the oldest open connection finishes', 'ties go to the lower-numbered server', 'done: the assignments and the final loads'],
    inputs: [
      { key: 'servers', label: 'Number of servers', type: 'int', default: '3', lo: 2, hi: 5 },
      { key: 'mode', label: 'Method', type: 'choice', options: [['least', 'Least connections'], ['two', 'Power of two choices']], default: 'least' },
      { key: 'events', label: 'Events: + (new connection), - (oldest one finishes)', type: 'text', default: '+ + + + - + + - - + +', max: 40 },
    ],
    presets: [
      { label: 'Finishing connections frees a server', values: { servers: '3', mode: 'least', events: '+ + + + - + + - - + +' } },
      { label: 'Two choices with two servers', values: { servers: '2', mode: 'two', events: '+ + + -' } },
      { label: 'Two choices with three servers', values: { servers: '3', mode: 'two', events: '+ +' } },
    ],
    run({ servers, mode, events }) {
      const n = servers, frames = [], loads = Array(n).fill(0), open = [], assigned = Array(n).fill(0), seqOut = [];
      let s = 1;
      const draw = () => { s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff; return s >>> 16; };
      const cols = ['Server', 'Open now', 'Assigned so far'];
      const snap = (line, note, hl) => frames.push({ line, note, ...T(cols, loads.map((l, i) => [`S${i + 1}`, l, assigned[i]]), hl) });
      const list = toks(events);
      if (list.some((x) => x !== '+' && x !== '-')) {
        snap(0, 'Events are + or -. This input has no answer.');
        snap(6, 'Stopped: no answer.');
        return { frames, result: null };
      }
      snap(0, `Every server starts with no open connections. Method: ${mode === 'least' ? 'least connections' : 'power of two choices'}.`);
      for (const e of list) {
        if (e === '+') {
          let c;
          if (mode === 'least') { c = 0; for (let i = 1; i < n; i++) if (loads[i] < loads[c]) c = i; }
          else {
            const a = draw() % n, x = draw() % (n - 1), b = x >= a ? x + 1 : x;
            c = loads[a] < loads[b] ? a : loads[b] < loads[a] ? b : Math.min(a, b);
          }
          loads[c] += 1; assigned[c] += 1; open.push(c); seqOut.push(c + 1);
          snap(3, `New connection goes to S${c + 1}, which now has ${loads[c]} open.`, { [`${c},1`]: 'done' });
        } else if (open.length) {
          const c = open.shift(); loads[c] -= 1;
          snap(4, `The oldest open connection on S${c + 1} finishes. It now has ${loads[c]} open.`);
        } else snap(4, 'A connection finishes, but none is open, so nothing changes.');
      }
      snap(6, `Done. Assignments: ${seqOut.join(', ') || 'none'}. Final open loads: ${loads.join(', ')}.`);
      return { frames, result: { assigned: seqOut, loads: loads.slice() } };
    },
    gen(r) {
      const k = Math.floor(r() * 11), out = [];
      for (let i = 0; i < k; i++) out.push(r() < 0.6 ? '+' : '-');
      return { servers: 2 + Math.floor(r() * 4), mode: r() < 0.5 ? 'least' : 'two', events: out.join(' ') };
    },
    tests: [
      { input: { servers: 3, mode: 'least', events: '+ + + + - + + - - + +' }, expect: { assigned: [1, 2, 3, 1, 1, 2, 3, 2], loads: [2, 2, 1] } },
      { input: { servers: 2, mode: 'least', events: '+ +' }, expect: { assigned: [1, 2], loads: [1, 1] } },
      { input: { servers: 2, mode: 'least', events: '+ + -' }, expect: { assigned: [1, 2], loads: [0, 1] } },
      { input: { servers: 3, mode: 'least', events: '-' }, expect: { assigned: [], loads: [0, 0, 0] } },
      { input: { servers: 3, mode: 'least', events: '' }, expect: { assigned: [], loads: [0, 0, 0] } },
      { input: { servers: 2, mode: 'two', events: '+ + + -' }, expect: { assigned: [1, 2, 1], loads: [1, 1] } },
      { input: { servers: 3, mode: 'two', events: '+ +' }, expect: { assigned: [1, 3], loads: [1, 0, 1] } },
      { input: { servers: 3, mode: 'least', events: 'x' }, expect: null },
    ],
  });

  /* ---------- table: LSM memtable flush and compaction ---------- */
  A.add({
    id: 'lsm-compaction', name: 'LSM tree: memtable flush and SSTable compaction', domain: 'swe', skill: 'swe.design', view: 'table', family: 'Storage engines',
    summary: 'A log-structured merge tree takes writes into a small sorted memory table. When that table is full, it is written out as an immutable sorted file, called an SSTable, and the newest files are kept first. A read checks memory, then the files from newest to oldest. Compaction merges several files into one, keeping the newest value for each key and dropping deletes. Writes stay fast because nothing is updated in place. Real engines attach a bloom filter to each file so a read can skip files that cannot hold the key; this lab does not. The lab uses a tiny memory table and few files, so each step is visible.',
    complexity: [['Write', 'O(log m) in memory, plus an occasional sorted flush'], ['Read', 'O(files) in the lab, one search per file'], ['Compaction', 'O(total entries) for the merge'], ['Write amplification', 'each entry is rewritten by every compaction it survives'], ['Read amplification', 'a read may search many files'],['Simplified here', 'single-letter keys, single-digit values, full merge of all files']],
    legend: { write: 'changed', compare: 'checked' },
    code: ['writes go to the memtable, a small sorted buffer in memory', 'for each operation:', '  put or delete: store the value (a delete stores a marker)', '  memtable full: flush it as a new sorted table, newest first', '  too many tables: merge them into one, newest value wins, drop deletes', '  read: check the memtable, then tables from newest to oldest', 'done: the tables and the answers to the reads'],
    inputs: [
      { key: 'memtable', label: 'Memtable size (keys)', type: 'int', default: '2', lo: 2, hi: 4 },
      { key: 'trigger', label: 'Tables that trigger a compaction',type: 'int', default: '3', lo: 2, hi: 4 },
      { key: 'ops', label: 'Operations: K=V put, K- delete, ?K read (K in A-H, V a digit)', type: 'text', default: 'A=1 B=2 C=3 A=4 ?A B- D=5 ?B E=6 F=7', max: 60 },
    ],
    presets: [
      { label: 'Delete followed by compaction removes the key', values: { memtable: '2', trigger: '2', ops: 'A=1 B=2 A- C=3 ?A' } },
      { label: 'Overwrite stays in memory', values: { memtable: '3', trigger: '2', ops: 'A=1 B=2 A=3 ?A' } },
      { label: 'Unknown operation (no answer)', values: { memtable: '2', trigger: '3', ops: 'A=1 x' } },
    ],
    run({ memtable, trigger, ops }) {
      const M = memtable, Tr = trigger, frames = [];
      let mem = {}, tables = [];
      const reads = [], events = [];
      const memRows = () => {
        const keys = Object.keys(mem).sort();
        return keys.length ? keys.map((k) => `${k}=${mem[k]}`).join(' ') : '(empty)';
      };
      const cols = ['Where', 'Contents'];
      const snap = (line, note, hl) => {
        const rows = [['memtable', memRows()], ...tables.map((t, i) => [`table ${i + 1}${i === 0 ? ' (newest)' : ''}`, t.map(([k, v]) => `${k}=${v}`).join(' ') || '(empty)'])];
        frames.push({ line, note, ...T(cols, rows, hl || {}) });
      };
      const parsed = [];
      for (const t of toks(ops)) {
        let m;
        if ((m = /^([A-H])=([0-9])$/.exec(t))) parsed.push({ kind: 'put', k: m[1], v: m[2] });
        else if ((m = /^([A-H])-$/.exec(t))) parsed.push({ kind: 'put', k: m[1], v: '-' });
        else if ((m = /^\?([A-H])$/.exec(t))) parsed.push({ kind: 'read', k: m[1] });
        else {
          snap(0, `"${t}" is not an operation. Write K=V, K- or ?K.`);
          snap(6, 'Stopped: no answer.');
          return { frames, result: null };
        }
      }
      snap(0, `Memtable holds ${M} key(s). When it is full it is flushed. Compaction runs when ${Tr} tables exist.`);
      const flushIfFull = () => {
        if (Object.keys(mem).length < M) return;
        const table = Object.keys(mem).sort().map((k) => [k, mem[k]]);
        tables.unshift(table); mem = {}; events.push('flush');
        snap(3, `The memtable is full, so it is written out as a sorted table, which becomes the newest table.`, { '0,1': 'write' });
        if (tables.length >= Tr) {
          const seen = new Set(), merged = [];
          for (const t of tables) for (const [k, v] of t) {
            if (seen.has(k)) continue;
            seen.add(k);
            if (v !== '-') merged.push([k, v]);
          }
          merged.sort((a, b) => (a[0] < b[0] ? -1 : 1));
          tables = merged.length ? [merged] : [];
          events.push('compact');
          snap(4, `${Tr} tables exist, so they are merged: the newest value of each key is kept and deletes are dropped.`);
        }
      };
      for (const o of parsed) {
        if (o.kind === 'put') {
          const isNew = !(o.k in mem);
          mem[o.k] = o.v;
          snap(2, o.v === '-' ? `Delete ${o.k}: store a delete marker in the memtable.` : `Put ${o.k}=${o.v} into the memtable${isNew ? '' : ', overwriting the old value'}.`, { '0,1': 'write' });
          flushIfFull();
        } else {
          let ans = null, where = 'nowhere';
          if (o.k in mem) { where = 'the memtable'; ans = mem[o.k] === '-' ? null : mem[o.k]; }
          else {
            for (let i = 0; i < tables.length; i++) {
              const hit = tables[i].find(([k]) => k === o.k);
              if (hit) { where = `table ${i + 1}`; ans = hit[1] === '-' ? null : hit[1]; break; }
            }
          }
          reads.push(ans);
          snap(5, `Read ${o.k}: ${where === 'nowhere' ? `no table has ${o.k}, so the answer is none` : ans === null ? `found a delete marker in ${where}, so the answer is none` : `found in ${where}, answer ${ans}`}.`, { '0,1': 'compare' });
        }
      }
      const memOut = Object.keys(mem).sort().map((k) => [k, mem[k]]);
      snap(6, `Done. ${tables.length} table(s) on disk, ${memOut.length} key(s) in memory.`);
      return { frames, result: { memtable: memOut, tables, reads, events } };
    },
    gen(r) {
      const k = Math.floor(r() * 11), out = [];
      for (let i = 0; i < k; i++) {
        const x = r(), key = 'ABCDE'[Math.floor(r() * 5)];
        out.push(x < 0.5 ? key + '=' + Math.floor(r() * 10) : x < 0.7 ? key + '-' : '?' + key);
      }
      return { memtable: 2 + Math.floor(r() * 3), trigger: 2 + Math.floor(r() * 2), ops: out.join(' ') };
    },
    tests: [
      { input: { memtable: 2, trigger: 3, ops: '' }, expect: { memtable: [], tables: [], reads: [], events: [] } },
      { input: { memtable: 2, trigger: 3, ops: 'A=1 B=2' }, expect: { memtable: [], tables: [[['A', '1'], ['B', '2']]], reads: [], events: ['flush'] } },
      { input: { memtable: 3, trigger: 2, ops: 'A=1 B=2 A=3 ?A' }, expect: { memtable: [['A', '3'], ['B', '2']], tables: [], reads: ['3'], events: [] } },
      { input: { memtable: 1, trigger: 2, ops: 'A=1 A- ?A' }, expect: { memtable: [], tables: [], reads: [null], events: ['flush', 'flush', 'compact'] } },
      { input: { memtable: 2, trigger: 3, ops: 'A=1 x' }, expect: null },
    ],
  });

  /* ---------- table: write-ahead log and crash recovery ---------- */
  A.add({
    id: 'write-ahead-log', name: 'Write-ahead log and crash recovery', domain: 'swe', skill: 'swe.design', view: 'table', family: 'Storage engines',
    summary: 'Before a change is applied to memory, it is appended to a log on disk. After a crash, memory is rebuilt by replaying the log from the start, so every write that was acknowledged comes back. A write that was only half written is detected and dropped, because it was never acknowledged. Real systems also force each record to disk (fsync) before the write is acknowledged, which this lab does not model. This lab uses one-letter keys and a simple torn-write marker, and it refuses reads and writes while the store is down.',
    complexity: [['Write', 'O(1) append, plus the in-memory update'], ['Recovery', 'O(log records) replay'], ['Space', 'grows with the log until it is checkpointed'], ['Simplified here', 'no checkpoints, no fsync, one torn record at a time, single-digit values']],
    legend: { write: 'changed', miss: 'half-written record' },
    code: ['append each change to the log on disk, then apply it to memory', 'for each operation:', '  put or delete: append a complete record, update memory, acknowledge; read: answer from memory','  power cut during a write: a half-written record is left, memory is lost', '  crash: memory is lost, the log survives', '  recovery: drop the half-written record, replay the complete records in order', 'done: memory equals a replay of the complete log'],
    inputs: [{ key: 'ops', label: 'Operations: K=V put, K- delete, K=V~ torn write (crash), ?K read, ! crash, R recover', type: 'text', default: 'A=1 B=2 C=3~ R ?A ?C B- ! R ?B', max: 60 }],
    presets: [
      { label: 'Torn write is dropped on recovery', values: { ops: 'A=1 B=2~ R ?B' } },
      { label: 'Crash and recovery keep the log', values: { ops: 'A=1 ! R' } },
      { label: 'Ends while down (no answer)', values: { ops: 'A=1 !' } },
    ],
    run({ ops }) {
      const frames = [], log = [];
      let mem = {}, down = false, discarded = 0;
      const reads = [];
      const logText = () => log.length ? log.map((r) => (r.torn ? `${r.key}=${r.value}(torn)` : r.del ? `${r.key}-` : `${r.key}=${r.value}`)).join('  ') : '(empty)';
      const memText = () => (down ? '(down)' : Object.keys(mem).sort().map((k) => `${k}=${mem[k]}`).join(' ') || '(empty)');
      const cols = ['#', 'Operation', 'Log on disk', 'Memory'], rows = [];
      const snap = (line, note, hl) => frames.push({ line, note, ...T(cols, rows.map((r) => r.slice()), hl || {}) });
      snap(0, 'The store starts empty and up. Each change is logged before it is applied.');
      const list = toks(ops);
      const stop = (note) => { snap(6, note); return { frames, result: null }; };
      for (let i = 0; i < list.length; i++) {
        const t = list[i];
        let m;
        const push = (text) => rows.push([i + 1, text, logText(), memText()]);
        if ((m = /^([A-E])=([0-9])~$/.exec(t))) {
          if (down) return stop(`"${t}" is refused: the store is down and must recover first.`);
          log.push({ torn: true, key: m[1], value: m[2] }); down = true;
          push(t);
          snap(3, `Power cut while writing ${m[1]}=${m[2]}: the record is half written and memory is lost.`, { [`${rows.length - 1},2`]: 'miss' });
        } else if ((m = /^([A-E])=([0-9])$/.exec(t))) {
          if (down) return stop(`"${t}" is refused: the store is down and must recover first.`);
          log.push({ key: m[1], value: m[2] }); mem[m[1]] = m[2];
          push(t);
          snap(2, `${m[1]}=${m[2]} is appended to the log, then applied to memory, and acknowledged.`, { [`${rows.length - 1},3`]: 'write' });
        } else if ((m = /^([A-E])-$/.exec(t))) {
          if (down) return stop(`"${t}" is refused: the store is down and must recover first.`);
          log.push({ key: m[1], del: true }); delete mem[m[1]];
          push(t);
          snap(2, `Delete ${m[1]} is appended to the log, then applied to memory.`, { [`${rows.length - 1},3`]: 'write' });
        } else if ((m = /^\?([A-E])$/.exec(t))) {
          if (down) return stop(`"${t}" is refused: the store is down and must recover first.`);
          reads.push(mem[m[1]] === undefined ? null : mem[m[1]]);
          push(t);
          snap(2, `Read ${m[1]}: answer ${reads[reads.length - 1] === null ? 'none' : reads[reads.length - 1]}, from memory.`);
        } else if (t === '!') {
          down = true; mem = {};
          push(t);
          snap(4, 'Crash: memory is lost. The log on disk is still there.', { [`${rows.length - 1},3`]: 'miss' });
        } else if (t === 'R') {
          const torn = log.filter((r) => r.torn).length;
          discarded += torn;
          const kept = log.filter((r) => !r.torn);
          log.length = 0; kept.forEach((r) => log.push(r));
          mem = {};
          kept.forEach((r) => { if (r.del) delete mem[r.key]; else mem[r.key] = r.value; });
          down = false;
          push(t);
          snap(5, `Recovery: ${torn} half-written record(s) dropped, then ${kept.length} complete record(s) replayed in order.`, { [`${rows.length - 1},3`]: 'write' });
        } else return stop(`"${t}" is not an operation. Write K=V, K=V~, K-, ?K, ! or R.`);
      }
      if (down) return stop('The store is still down at the end, so there is no answer. Recover with R first.');
      const memOut = Object.keys(mem).sort().map((k) => [k, mem[k]]);
      snap(6, `Done. Memory holds ${memOut.length} key(s), rebuilt from ${log.length} complete record(s).`);
      return { frames, result: { memory: memOut, records: log.length, discarded, reads } };
    },
    gen(r) {
      const k = Math.floor(r() * 9), out = [];
      for (let i = 0; i < k; i++) {
        const x = r(), key = 'ABCDE'[Math.floor(r() * 5)];
        out.push(x < 0.35 ? key + '=' + Math.floor(r() * 10) : x < 0.45 ? key + '=' + Math.floor(r() * 10) + '~' : x < 0.6 ? key + '-' : x < 0.75 ? '?' + key : x < 0.87 ? '!' : 'R');
      }
      return { ops: out.join(' ') };
    },
    tests: [
      { input: { ops: '' }, expect: { memory: [], records: 0, discarded: 0, reads: [] } },
      { input: { ops: 'A=1 A=2 ?A' }, expect: { memory: [['A', '2']], records: 2, discarded: 0, reads: ['2'] } },
      { input: { ops: 'A=1 B=2~ R ?B' }, expect: { memory: [['A', '1']], records: 1, discarded: 1, reads: [null] } },
      { input: { ops: 'A=1 ! R' }, expect: { memory: [['A', '1']], records: 1, discarded: 0, reads: [] } },
      { input: { ops: 'A=1 !' }, expect: null },
      { input: { ops: 'A=1~ A=2' }, expect: null },
    ],
  });

  /* ---------- table: hinted handoff (sloppy quorum) ---------- */
  A.add({
    id: 'hinted-handoff', name: 'Sloppy quorum with hinted handoff', domain: 'swe', skill: 'swe.design', view: 'table', family: 'Replication and consistency',
    summary: 'A key has a preference list of owner nodes. When an owner is down, a strict quorum simply fails to reach it. A sloppy quorum instead writes the value to the next healthy node outside the list, and leaves a hint naming the owner it stands in for. When the owner returns, the hint is handed back and deleted. Writes stay available during outages, but a successful sloppy write does not promise that a read will see it straight away.',
    complexity: [['Time per write', 'O(N) node writes plus a scan of the ring'], ['Space', 'O(keys × N) copies'], ['Guarantee', 'a write counts as acknowledged only when W nodes stored it'], ['Simplified here', 'one write per key, fixed hash slot, no reads']],
    legend: { write: 'changed' },
    code: ['the owners are the N nodes starting at the key hash slot', 'for each key, for each owner in order:', '  owner up: store the value there', '  owner down: strict mode stores nothing; sloppy mode queues a hint', '  sloppy: store the queued copies on the next up nodes outside the owners, each with a hint', 'acknowledgements >= W: the write succeeds', 'when an owner is up again: its hinted copies are handed over and deleted', 'done: copies and hints on every node'],
    inputs: [
      { key: 'nodes', label: 'Nodes on the ring, in order (space separated)', type: 'text', default: 'A B C D E', max: 40 },
      { key: 'n', label: 'Owners per key (N)', type: 'int', default: '3', lo: 1, hi: 3 },
      { key: 'w', label: 'Acknowledgements needed (W)', type: 'int', default: '2', lo: 1, hi: 3 },
      { key: 'mode', label: 'Quorum', type: 'choice', options: [['strict', 'Strict (owners only)'], ['sloppy', 'Sloppy (hinted handoff)']], default: 'sloppy' },
      { key: 'down', label: 'Down during the writes (space separated)', type: 'text', default: 'B', max: 40 },
      { key: 'recover', label: 'Back up before handoff (space separated)', type: 'text', default: 'B', max: 40 },
      { key: 'writes', label: 'Writes as key=value (space separated)', type: 'text', default: 'x=1 y=2 z=3', max: 60 },
    ],
    presets: [
      { label: 'Strict quorum fails when an owner is down', values: { nodes: 'A B C', n: '2', w: '2', mode: 'strict', down: 'A', recover: '', writes: 'k=1' } },
      { label: 'Sloppy quorum: hint is handed back', values: { nodes: 'A B C', n: '2', w: '1', mode: 'sloppy', down: 'A', recover: 'A', writes: 'k=1' } },
      { label: 'W larger than N (no answer)', values: { nodes: 'A B C', n: '2', w: '3', mode: 'sloppy', down: '', recover: '', writes: '' } },
    ],
    run({ nodes, n, w, mode, down, recover, writes }) {
      const frames = [];
      const N = namesOf(nodes), D = namesOf(down), Rc = namesOf(recover);
      const parsedW = [];
      let okInput = N && N.length >= 1 && n >= 1 && n <= 3 && n <= N.length && w >= 1 && w <= n && D && Rc && D.every((x) => N.includes(x)) && Rc.every((x) => N.includes(x));
      for (const t of toks(writes)) {
        const m = /^([A-Za-z0-9]+)=([A-Za-z0-9]+)$/.exec(t);
        if (!m || parsedW.some((p) => p.k === m[1])) { okInput = false; break; }
        parsedW.push({ k: m[1], v: m[2] });
      }
      if (!okInput) {
        frames.push({ line: 0, note: 'The inputs are not valid: N must fit the node list, W must be between 1 and N, down and recover must name listed nodes, and each key is written once.', ...T(['Node', 'Copies (key=value)', 'Hints (key for owner)'], [], {}) });
        frames.push({ line: 6, note: 'Stopped: no answer.', ...T(['Node', 'Copies (key=value)', 'Hints (key for owner)'], [], {}) });
        return { frames, result: null };
      }
      const isDown = (x) => D.includes(x);
      const copies = {}, hints = {};
      N.forEach((x) => { copies[x] = {}; hints[x] = {}; });
      const cols = ['Node', 'Copies (key=value)', 'Hints (key for owner)'];
      const snap = (line, note, hl) => frames.push({
        line, note,
        ...T(cols, N.map((x) => [x, Object.keys(copies[x]).sort().map((k) => `${k}=${copies[x][k]}`).join(' ') || '(none)', Object.keys(hints[x]).sort().map((k) => `${k} for ${hints[x][k]}`).join(' ') || '(none)']), hl || {}),
      });
      snap(0, `Owners: the ${n} nodes that start at each key's hash slot. Down at write time: ${D.join(' ') || 'none'}. Mode: ${mode}.`);
      const ok = {}, acks = {};
      for (const { k, v } of parsedW) {
        const p = hash32(k) % N.length;
        const pref = Array.from({ length: n }, (_, i) => N[(p + i) % N.length]);
        const pending = [];
        let a = 0;
        for (const o of pref) {
          if (!isDown(o)) {
            copies[o][k] = v; a++;
            snap(2, `${k}: owner ${o} is up and stores ${k}=${v}.`, { [`${N.indexOf(o)},1`]: 'write' });
          } else if (mode === 'sloppy') {
            pending.push(o);
            snap(3, `${k}: owner ${o} is down, so its copy waits for a stand-in.`);
          } else snap(3, `${k}: owner ${o} is down. Strict mode stores nothing there.`);
        }
        for (let i = 0; pending.length && i < N.length; i++) {
          const c = N[(p + n + i) % N.length];
          if (pref.includes(c) || isDown(c)) continue;
          const o = pending.shift();
          copies[c][k] = v; hints[c][k] = o; a++;
          snap(4, `${k}: ${c} is up and is not an owner, so it holds ${k}=${v} as a hint for ${o}.`, { [`${N.indexOf(c)},1`]: 'write' });
        }
        ok[k] = a >= w; acks[k] = a;
        snap(5, `${k}: ${a} acknowledgement(s), W = ${w}. The write ${a >= w ? 'succeeds' : 'fails'}.`);
      }
      const upNow = (x) => !isDown(x) || Rc.includes(x);
      N.forEach((F) => {
        if (!upNow(F)) return;
        for (const k of Object.keys(hints[F]).sort()) {
          const O = hints[F][k];
          if (!upNow(O)) continue;
          copies[O][k] = copies[F][k];
          delete copies[F][k]; delete hints[F][k];
          snap(6, `${F} hands ${k} back to ${O}, which is up again. ${F} drops its copy and its hint.`, { [`${N.indexOf(O)},1`]: 'done' });
        }
      });
      const copiesOut = {}, hintsOut = {};
      N.forEach((x) => { copiesOut[x] = { ...copies[x] }; hintsOut[x] = { ...hints[x] }; });
      snap(7, 'Done. Each hint whose owner is up has been handed back; the others wait for their owners.');
      return { frames, result: { ok, acks, copies: copiesOut, hints: hintsOut } };
    },
    gen(r) {
      const names = ['A', 'B', 'C', 'D'], m = 2 + Math.floor(r() * 3), nodes = names.slice(0, m);
      const n = 1 + Math.floor(r() * m), w = 1 + Math.floor(r() * n);
      const down = nodes.filter(() => r() < 0.4).join(' ');
      const writes = [];
      const k = Math.floor(r() * 4);
      for (let i = 0; i < k; i++) writes.push('k' + (i + 1) + '=' + Math.floor(r() * 10));
      return { nodes: nodes.join(' '), n, w, mode: r() < 0.5 ? 'strict' : 'sloppy', down, recover: down.split(' ').filter((x) => x && r() < 0.5).join(' '), writes: writes.join(' ') };
    },
    tests: [
      { input: { nodes: 'A B C', n: 2, w: 2, mode: 'strict', down: 'A', recover: '', writes: '' }, expect: { ok: {}, acks: {}, copies: { A: {}, B: {}, C: {} }, hints: { A: {}, B: {}, C: {} } } },
      { input: { nodes: 'A B C', n: 2, w: 2, mode: 'strict', down: 'A', recover: '', writes: 'k=1' }, expect: { ok: { k: false }, acks: { k: 1 }, copies: { A: {}, B: {}, C: { k: '1' } }, hints: { A: {}, B: {}, C: {} } } },
      { input: { nodes: 'A B C', n: 2, w: 1, mode: 'sloppy', down: 'A', recover: '', writes: 'k=1' }, expect: { ok: { k: true }, acks: { k: 2 }, copies: { A: {}, B: { k: '1' }, C: { k: '1' } }, hints: { A: {}, B: { k: 'A' }, C: {} } } },
      { input: { nodes: 'A B C', n: 2, w: 3, mode: 'sloppy', down: '', recover: '', writes: '' }, expect: null },
      { input: { nodes: 'A B C', n: 2, w: 1, mode: 'sloppy', down: 'Z', recover: '', writes: '' }, expect: null },
    ],
  });

  /* ---------- table: read repair and anti-entropy ---------- */
  A.add({
    id: 'read-repair', name: 'Read repair and anti-entropy with version numbers', domain: 'swe', skill: 'swe.design', view: 'table', family: 'Replication and consistency',
    summary: 'Each replica stores a version number with its value. A write gives the value the next version and stores it on every replica that is up. A read asks the replicas that are up, returns the value with the highest version, and repairs any replica that answered with an older one. Anti-entropy does the same across all up replicas in the background, so values converge even when nobody reads them. This lab uses one key, three replicas and a fixed version rule.',
    complexity: [['Read', 'O(replicas) requests, plus one repair write per stale replica'], ['Space', 'O(1) per replica'], ['Guarantee', 'after a repair, every up replica holds the newest version it saw'], ['Simplified here', 'versions from up replicas only, one key, instant messages']],
    legend: { write: 'changed', compare: 'read' },
    code: ['each replica stores a version and a value; version 0 means never written', 'write: version = highest up version + 1, stored on every up replica', 'read: ask every up replica and return the highest-version value', '  read repair: give each up replica that is behind the newest value', 'anti-entropy: every up replica copies the newest value it sees', 'a replica that is down misses writes and falls behind', 'done: the replicas, the reads and the number of repairs'],
    inputs: [{ key: 'ops', label: 'Operations: =V write, -A replica down, +A replica up, ? read, * anti-entropy', type: 'text', default: '=x -C =y +C ? =z -A =w +A *', max: 60 }],
    presets: [
      { label: 'Read repairs a replica that missed a write', values: { ops: '=x -C =y +C ?' } },
      { label: 'No replica up (no answer)', values: { ops: '=x -A -B -C ?' } },
      { label: 'Unknown operation (no answer)', values: { ops: 'q' } },
    ],
    run({ ops }) {
      const names = ['A', 'B', 'C'], frames = [], reads = [];
      const rep = {};
      names.forEach((x) => { rep[x] = { v: 0, val: '', up: true }; });
      let repairs = 0;
      const cols = ['Replica', 'Up?', 'Version', 'Value'];
      const snap = (line, note, hl) => frames.push({ line, note, ...T(cols, names.map((x) => [x, rep[x].up ? 'yes' : 'no', rep[x].v, rep[x].val]), hl || {}), vars: { repairs } });
      snap(0, 'All three replicas are up, at version 0, with no value.');
      const ups = () => names.filter((x) => rep[x].up);
      const newest = (list) => list.reduce((best, x) => (best === null || rep[x].v > rep[best].v ? x : best), null);
      for (const t of toks(ops)) {
        let m;
        if ((m = /^=([0-9a-z])$/.exec(t))) {
          const up = ups();
          if (!up.length) { snap(6, 'No replica is up, so the write has no answer.'); return { frames, result: null }; }
          const nv = Math.max(...up.map((x) => rep[x].v)) + 1;
          up.forEach((x) => { rep[x].v = nv; rep[x].val = m[1]; });
          snap(1, `Write ${m[1]} gets version ${nv} and is stored on every up replica.`, Object.fromEntries(up.map((x) => [`${names.indexOf(x)},2`, 'write'])));
        } else if ((m = /^-([ABC])$/.exec(t))) {
          rep[m[1]].up = false;
          snap(5, `${m[1]} goes down and will miss later writes.`);
        } else if ((m = /^\+([ABC])$/.exec(t))) {
          rep[m[1]].up = true;
          snap(5, `${m[1]} is back up, still at version ${rep[m[1]].v}.`);
        } else if (t === '?') {
          const up = ups();
          if (!up.length) { snap(6, 'No replica is up, so the read has no answer.'); return { frames, result: null }; }
          const best = newest(up), val = rep[best].val;
          reads.push(val);
          const fix = up.filter((x) => rep[x].v < rep[best].v);
          fix.forEach((x) => { rep[x].v = rep[best].v; rep[x].val = val; repairs++; });
          snap(3, `Read returns ${val} from version ${rep[best].v}. ${fix.length ? `Read repair copies it to ${fix.join(', ')}.` : 'Every up replica already agrees.'}`, Object.fromEntries(fix.map((x) => [`${names.indexOf(x)},2`, 'write'])));
        } else if (t === '*') {
          const up = ups();
          if (!up.length) { snap(6, 'No replica is up, so anti-entropy has no answer.'); return { frames, result: null }; }
          const best = newest(up), fix = up.filter((x) => rep[x].v < rep[best].v);
          fix.forEach((x) => { rep[x].v = rep[best].v; rep[x].val = rep[best].val; repairs++; });
          snap(4, `Anti-entropy copies version ${rep[best].v} to ${fix.length ? fix.join(', ') : 'nobody, because all agree'}.`, Object.fromEntries(fix.map((x) => [`${names.indexOf(x)},2`, 'write'])));
        } else {
          snap(0, `"${t}" is not an operation. Write =V, -A, +A, ? or *.`);
          snap(6, 'Stopped: no answer.');
          return { frames, result: null };
        }
      }
      const out = {};
      names.forEach((x) => { out[x] = [rep[x].v, rep[x].val]; });
      snap(6, `Done. ${reads.length} read(s), ${repairs} repair(s).`);
      return { frames, result: { replicas: out, reads, repairs } };
    },
    gen(r) {
      const k = Math.floor(r() * 9), out = [];
      for (let i = 0; i < k; i++) {
        const x = r();
        out.push(x < 0.3 ? '=' + 'xyzw'[Math.floor(r() * 4)] : x < 0.5 ? '-' + 'ABC'[Math.floor(r() * 3)] : x < 0.7 ? '+' + 'ABC'[Math.floor(r() * 3)] : x < 0.9 ? '?' : '*');
      }
      return { ops: out.join(' ') };
    },
    tests: [
      { input: { ops: '' }, expect: { replicas: { A: [0, ''], B: [0, ''], C: [0, ''] }, reads: [], repairs: 0 } },
      { input: { ops: '-A =x ?' }, expect: { replicas: { A: [0, ''], B: [1, 'x'], C: [1, 'x'] }, reads: ['x'], repairs: 0 } },
      { input: { ops: '=x -C =y +C ?' }, expect: { replicas: { A: [2, 'y'], B: [2, 'y'], C: [2, 'y'] }, reads: ['y'], repairs: 1 } },
      { input: { ops: '-A -B -C ?' }, expect: null },
      { input: { ops: 'q' }, expect: null },
    ],
  });

  /* ---------- table: saga with compensating actions ---------- */
  A.add({
    id: 'saga-compensation', name: 'Saga with compensating actions', domain: 'swe', skill: 'swe.design', view: 'table', family: 'Transactions and messaging',
    summary: 'A saga runs a long business task as a list of local steps. Each step has an action and a compensating action that undoes it. Nothing is rolled back in one atomic transaction, so the undo is itself a business action, such as a refund. Other readers can see the half-finished state between steps, because there is no isolation. If a step fails, the saga stops starting new steps and runs the compensations of the completed steps, newest first. The lab shows which steps ran, which were skipped, and which were undone.',
    complexity: [['Time', 'O(steps) actions, plus O(completed) compensations on failure'], ['Space', 'O(steps)'], ['Guarantee', 'each completed step is compensated after a later failure'], ['Simplified here', 'compensations always succeed, no retries']],
    legend: { hit: 'done', miss: 'failed', active: 'undone', visited: 'skipped' },
    code: ['run the steps in order; each step has an action and an undo', 'for each step: run its action', '  success: mark it done and go on', '  failure: stop starting new steps', 'compensate: undo each done step, newest first', 'skipped steps never ran, so they have nothing to undo', 'done: committed, or compensated after a failure'],
    inputs: [
      { key: 'steps', label: 'Steps in order (space separated names)', type: 'text', default: 'reserve charge ship notify email', max: 60 },
      { key: 'fail', label: 'Step whose action fails (blank for none)', type: 'text', default: 'ship', max: 12 },
    ],
    presets: [
      { label: 'No failure: all steps commit', values: { steps: 'reserve charge ship', fail: '' } },
      { label: 'First step fails: nothing to undo', values: { steps: 'a b', fail: 'a' } },
      { label: 'Duplicate step name (no answer)', values: { steps: 'a b a', fail: '' } },
    ],
    run({ steps, fail }) {
      const names = namesOf(steps), frames = [];
      if (!names || new Set(names).size !== names.length || (fail !== '' && !(names || []).includes(fail))) {
        frames.push({ line: 0, note: 'Step names must be unique letters or digits, and the failing step must be one of them (or blank).', ...T(['Step', 'Action', 'Compensation', 'State'], [], {}) });
        frames.push({ line: 6, note: 'Stopped: no answer.', ...T(['Step', 'Action', 'Compensation', 'State'], [], {}) });
        return { frames, result: null };
      }
      const st = names.map(() => 'pending');
      const cols = ['Step', 'Action', 'Compensation', 'State'];
      const snap = (line, note, hl) => frames.push({ line, note, ...T(cols, names.map((n, i) => [n, 'do ' + n, 'undo ' + n, st[i]]), hl || {}) });
      snap(0, names.length ? `${names.length} step(s) run in order. Each one that succeeds can be undone later.` : 'There are no steps, so the saga commits at once.');
      const done = [], comp = [];
      let failed = -1;
      for (let i = 0; i < names.length; i++) {
        if (names[i] === fail) {
          failed = i; st[i] = 'failed';
          snap(3, `The action for ${names[i]} fails, so no new step starts.`, { [`${i},3`]: 'miss' });
          break;
        }
        st[i] = 'done'; done.push(names[i]);
        snap(2, `${names[i]} succeeds and is marked done.`, { [`${i},3`]: 'hit' });
      }
      if (failed >= 0) {
        for (let i = failed + 1; i < names.length; i++) { st[i] = 'skipped'; snap(5, `${names[i]} never runs, so it has nothing to undo.`); }
        snap(4, 'Compensate: undo the completed steps, newest first.');
        for (let i = failed - 1; i >= 0; i--) {
          if (st[i] !== 'done') continue;
          st[i] = 'undone'; comp.push(names[i]);
          snap(4, `Undo ${names[i]}.`, { [`${i},3`]: 'active' });
        }
      }
      const status = failed >= 0 ? 'compensated' : 'committed';
      snap(6, `Done. Saga ${status}.`);
      return { frames, result: { status, done, compensated: comp } };
    },
    gen(r) {
      const pool = 'pqrs', k = Math.floor(r() * 5), names = [];
      for (let i = 0; i < k; i++) names.push(pool[i % 4]);
      const fail = names.length && r() < 0.6 ? names[Math.floor(r() * names.length)] : '';
      return { steps: names.join(' '), fail };
    },
    tests: [
      { input: { steps: 'a b c', fail: '' }, expect: { status: 'committed', done: ['a', 'b', 'c'], compensated: [] } },
      { input: { steps: 'a b c', fail: 'b' }, expect: { status: 'compensated', done: ['a'], compensated: ['a'] } },
      { input: { steps: '', fail: '' }, expect: { status: 'committed', done: [], compensated: [] } },
      { input: { steps: 'a', fail: 'a' }, expect: { status: 'compensated', done: [], compensated: [] } },
      { input: { steps: 'a b a', fail: '' }, expect: null },
      { input: { steps: 'a b', fail: 'z' }, expect: null },
    ],
  });

  /* ---------- table: transactional outbox and relay ---------- */
  A.add({
    id: 'outbox-pattern', name: 'Transactional outbox and relay', domain: 'swe', skill: 'swe.design', view: 'table', family: 'Transactions and messaging',
    summary: 'Write the business change and an outbox message in one local transaction, so both are saved or neither is. A relay then reads the unsent outbox rows, publishes them in order, and marks each one sent. If the relay crashes after publishing but before marking, the message is published again, so the consumer must ignore repeats by message id. Publishing to the broker straight after the database write would be a dual write, which can leave the two systems disagreeing. The lab shows delivery that is at least once, and an effect that is applied once.',
    complexity: [['Write', 'O(1) extra row per change'], ['Relay', 'O(unsent messages)'], ['Delivery', 'at least once'], ['Simplified here', 'single-letter payloads, one relay, no broker failures']],
    legend: { write: 'changed', done: 'published' },
    code: ['a change and its outbox row are saved in one transaction, or neither is', 'commit (+x): write the business row and the outbox row together', 'failure (!x): roll back, so nothing is written', 'relay: publish unsent outbox rows in order (a publish can repeat)', 'mark a row sent only after its publish succeeded', 'consumer: apply a message only if its id is new', 'done: every committed change is delivered at least once'],
    inputs: [{ key: 'ops', label: 'Operations: +x commit, !x failed change, > relay all, / relay one then crash', type: 'text', default: '+a +b / > !z +c >', max: 60 }],
    presets: [
      { label: 'Relay crash repeats a message', values: { ops: '+a +b / >' } },
      { label: 'Relay with nothing unsent', values: { ops: '+a +b > /' } },
      { label: 'Unknown operation (no answer)', values: { ops: '+a ?' } },
    ],
    run({ ops }) {
      const frames = [], records = [], outbox = [], broker = [];
      const oText = () => outbox.map((e) => `${e.id}:${e.sent ? 'sent' : 'unsent'}`).join(' ') || '(empty)';
      const bText = () => broker.join(' ') || '(empty)';
      const rText = () => records.join(' ') || '(empty)';
      const cols = ['Step', 'Action', 'Records', 'Outbox (id: state)', 'Broker log'], rows = [];
      const snap = (line, note, hl) => frames.push({ line, note, ...T(cols, rows.map((r) => r.slice()), hl || {}) });
      snap(0, 'Nothing is saved, published or applied yet.');
      const list = toks(ops);
      for (let i = 0; i < list.length; i++) {
        const t = list[i];
        let m;
        const add = (action) => rows.push([i + 1, action, rText(), oText(), bText()]);
        if ((m = /^\+([a-z])$/.exec(t))) {
          records.push(m[1]); outbox.push({ id: 'm' + (outbox.length + 1), payload: m[1], sent: false });
          add(t);
          snap(1, `${m[1]} and its outbox message ${outbox[outbox.length - 1].id} are saved in one transaction.`, { [`${rows.length - 1},2`]: 'write' });
        } else if ((m = /^!([a-z])$/.exec(t))) {
          add(t);
          snap(2, `The change ${m[1]} fails and is rolled back: no row and no message are written.`, { [`${rows.length - 1},1`]: 'miss' });
          snap(2, 'Nothing was saved, so the relay has nothing to publish for this change.');
        } else if (t === '>') {
          const pending = outbox.filter((e) => !e.sent);
          pending.forEach((e) => { broker.push(e.id); e.sent = true; });
          add(t);
          snap(3, pending.length ? `The relay publishes ${pending.map((e) => e.id).join(', ')} in order and marks each one sent.` : 'The relay finds nothing unsent.', { [`${rows.length - 1},4`]: 'done' });
        } else if (t === '/') {
          const first = outbox.find((e) => !e.sent);
          if (first) broker.push(first.id);
          add(t);
          snap(4, first ? `The relay publishes ${first.id}, then crashes before marking it sent. It will be published again.` : 'The relay has nothing to publish, so the crash changes nothing.', { [`${rows.length - 1},4`]: 'miss' });
        } else return stop(list[i]);
      }
      function stop(bad) { snap(6, `"${bad}" is not an operation. Write +x, !x, > or /.`); return { frames, result: null }; }
      const seen = new Set(), applied = [];
      for (const id of broker) {
        if (seen.has(id)) continue;
        seen.add(id);
        applied.push(outbox.find((e) => e.id === id).payload);
      }
      const unsent = outbox.filter((e) => !e.sent).map((e) => e.id);
      snap(6, `Done. The consumer applied ${applied.length} change(s), ignoring ${broker.length - applied.length} repeat(s).`);
      return { frames, result: { records: records.slice(), broker: broker.slice(), applied, unsent } };
    },
    gen(r) {
      const k = Math.floor(r() * 9), out = [];
      for (let i = 0; i < k; i++) { const x = r(); out.push(x < 0.4 ? '+' + 'abc'[Math.floor(r() * 3)] : x < 0.5 ? '!' + 'abc'[Math.floor(r() * 3)] : x < 0.75 ? '>' : '/'); }
      return { ops: out.join(' ') };
    },
    tests: [
      { input: { ops: '' }, expect: { records: [], broker: [], applied: [], unsent: [] } },
      { input: { ops: '+a >' }, expect: { records: ['a'], broker: ['m1'], applied: ['a'], unsent: [] } },
      { input: { ops: '+a /' }, expect: { records: ['a'], broker: ['m1'], applied: ['a'], unsent: ['m1'] } },
      { input: { ops: '!z' }, expect: { records: [], broker: [], applied: [], unsent: [] } },
      { input: { ops: '+a ?' }, expect: null },
      { input: { ops: '+a +b > /' }, expect: { records: ['a', 'b'], broker: ['m1', 'm2'], applied: ['a', 'b'], unsent: [] } },
    ],
  });

  /* ---------- timeline: leases and fencing tokens ---------- */
  A.add({
    id: 'fencing-token', name: 'Leases and fencing tokens', domain: 'swe', skill: 'swe.design', view: 'gantt', family: 'Leases and locks',
    summary: 'A lock lease can expire while its holder is paused, and the holder may then write as if it still held the lock. A fencing token is a number that increases with each grant. The storage accepts a write only if its token is at least the highest token it has already accepted, so a stale holder is refused. The lab grants leases one after another and shows a paused holder whose late write is rejected, because a newer holder has already written with a higher token.',
    complexity: [['Grant', 'O(1) per request'], ['Storage check', 'O(1) per write'], ['Guarantee', 'accepted writes carry non-decreasing tokens'], ['Simplified here', 'FIFO grants, instant messages, one resource']],
    legend: { active: 'lease' },
    code: ['the lock service grants leases one after another', 'a client asks at its request time: wait until the last lease ends', 'grant: token = last token + 1; lease = [start, start + duration)', 'the client writes with its token (a pause can delay the write)', 'storage: if the token is lower than the highest accepted, reject', 'otherwise accept the write and remember the token', 'done: accepted writes carry increasing tokens'],
    inputs: [{ key: 'requests', label: 'Requests as C@time+duration, optional ~delay for the write (C is A, B or C)', type: 'text', default: 'A@0+4~6 B@1+5 C@2+3', max: 80 }],
    presets: [
      { label: 'Paused holder is fenced off', values: { requests: 'A@0+4~6 B@1+5' } },
      { label: 'Single request', values: { requests: 'A@0+4' } },
      { label: 'Zero duration (no answer)', values: { requests: 'A@0+0' } },
    ],
    run({ requests }) {
      const frames = [], reqs = [];
      for (const t of toks(requests)) {
        const m = /^([A-C])@(\d+)\+(\d+)(?:~(\d+))?$/.exec(t);
        if (!m || +m[3] < 1) {
          frames.push({ line: 0, note: `"${t}" is not a request. Write C@time+duration (duration at least 1), with an optional ~delay.`, segments: [], end: 1, now: 0 });
          frames.push({ line: 6, note: 'Stopped: no answer.', segments: [], end: 1, now: 0 });
          return { frames, result: null };
        }
        reqs.push({ c: m[1], t: +m[2], d: +m[3], off: m[4] === undefined ? 0 : +m[4] });
      }
      for (let i = 1; i < reqs.length; i++) if (reqs[i].t < reqs[i - 1].t) {
        frames.push({ line: 1, note: 'Request times must not go backward. This input has no answer.', segments: [], end: 1, now: 0 });
        frames.push({ line: 6, note: 'Stopped: no answer.', segments: [], end: 1, now: 0 });
        return { frames, result: null };
      }
      const grants = [], segs = [], writesDone = [];
      let lockEnd = 0;
      reqs.forEach((q, i) => {
        const start = Math.max(q.t, lockEnd), token = i + 1, end = start + q.d;
        lockEnd = end;
        grants.push({ c: q.c, token, start, end, writeAt: start + q.off, idx: i });
      });
      const endOf = () => Math.max(1, ...grants.map((g) => g.end), ...grants.map((g) => g.writeAt)) + 1;
      const E = endOf();
      const segOf = (now) => grants.filter((g) => g.start <= now).map((g) => ({ start: g.start, end: g.end, label: `${g.c} #${g.token}` }));
      frames.push({ line: 0, note: 'The lock service grants leases one after another. Each grant gets the next token.', segments: [], end: E, now: 0 });
      grants.forEach((g) => {
        const q = reqs[g.idx];
        const waits = g.start > q.t;
        frames.push({ line: 1, note: `${g.c} asks at time ${q.t}. ${waits ? `The last lease runs until ${g.start}, so ${g.c} waits until then.` : 'The lock is free, so it is granted at once.'}`, segments: segOf(q.t), end: E, now: q.t });
        frames.push({ line: 2, note: `${g.c} gets token ${g.token}. Its lease covers [${g.start}, ${g.end}).`, segments: segOf(g.start), end: E, now: g.start });
      });
      const order = grants.slice().sort((a, b) => a.writeAt - b.writeAt || a.idx - b.idx);
      let maxSeen = 0;
      order.forEach((g) => {
        frames.push({ line: 3, note: `${g.c} writes with token ${g.token} at time ${g.writeAt}.`, segments: segOf(g.writeAt), end: E, now: g.writeAt, also: [{ view: 'table', title: 'Storage log', cols: ['Client', 'Token', 'Write time', 'Verdict'], rows: writesDone.map((x) => x.slice()), hl: {} }] });
        if (g.token < maxSeen) { g.verdict = 'rejected'; frames.push({ line: 4, note: `Token ${g.token} is lower than the highest accepted token ${maxSeen}, so storage rejects the stale write.`, segments: segOf(g.writeAt), end: E, now: g.writeAt }); }
        else { g.verdict = 'accepted'; maxSeen = g.token; frames.push({ line: 5, note: `Token ${g.token} is not lower than ${maxSeen}, so storage accepts it and remembers ${g.token}.`, segments: segOf(g.writeAt), end: E, now: g.writeAt }); }
        writesDone.push([g.c, g.token, g.writeAt, g.verdict]);
      });
      frames.push({ line: 6, note: 'Done. Only writes with the newest token were accepted.', segments: segOf(E), end: E, now: E });
      return { frames, result: { grants: grants.map((g) => [g.c, g.token, g.start, g.end]), writes: writesDone } };
    },
    gen(r) {
      const k = 1 + Math.floor(r() * 4), out = [];
      let t = 0;
      for (let i = 0; i < k; i++) {
        t += Math.floor(r() * 4);
        const c = 'ABC'[Math.floor(r() * 3)], d = 1 + Math.floor(r() * 5);
        out.push(`${c}@${t}+${d}` + (r() < 0.5 ? '~' + Math.floor(r() * 9) : ''));
      }
      return { requests: out.join(' ') };
    },
    tests: [
      { input: { requests: '' }, expect: { grants: [], writes: [] } },
      { input: { requests: 'A@0+4' }, expect: { grants: [['A', 1, 0, 4]], writes: [['A', 1, 0, 'accepted']] } },
      { input: { requests: 'A@0+4~6 B@1+5' }, expect: { grants: [['A', 1, 0, 4], ['B', 2, 4, 9]], writes: [['B', 2, 4, 'accepted'], ['A', 1, 6, 'rejected']] } },
      { input: { requests: 'A@5+2 B@1+2' }, expect: null },
      { input: { requests: 'A@0' }, expect: null },
      { input: { requests: 'A@0+0' }, expect: null },
    ],
  });

  /* ---------- table: geohash encoding ---------- */
  const B32 = '0123456789bcdefghjkmnpqrstuvwxyz';
  A.add({
    id: 'geohash', name: 'Geohash encoding for nearby search', domain: 'swe', skill: 'swe.design', view: 'table', family: 'Location indexing',
    summary: 'A geohash turns a latitude and longitude into a short string by halving the map again and again, alternating longitude and latitude. Each bit says which half holds the point, and every five bits become one base-32 character. Points that share a prefix lie in the same box, so a database can find nearby places with a prefix range. A longer string gives a smaller box. Points just across a box edge can share no prefix at all, which is the known weak spot of the method.',
    complexity: [['Encode', 'O(precision × 5) bit steps'], ['Space', 'O(precision)'], ['Nearby search', 'prefix range lookup; check neighbour boxes too'], ['Simplified here', 'encode only, no neighbour list']],
    legend: { write: 'bit set to 1', compare: 'checked' },
    code: ['start with longitude -180..180 and latitude -90..90', 'for each bit, alternating longitude then latitude:', '  middle = (low + high) / 2', '  bit = 1 if the value is at or above the middle, else 0', '  bit 1: low = middle; bit 0: high = middle', 'every 5 bits: one character from the base-32 alphabet', 'done: the hash, and the final box'],
    inputs: [
      { key: 'point', label: 'Latitude and longitude (for example 51.5 -0.12)', type: 'numbers', default: '51.5 -0.12', min: 2, max: 2, lo: -180, hi: 180 },
      { key: 'precision', label: 'Characters in the hash', type: 'int', default: '5', lo: 1, hi: 8 },
    ],
    presets: [
      { label: 'Origin, one character', values: { point: '0 0', precision: '1' } },
      { label: 'Top corner (edge values)', values: { point: '90 180', precision: '1' } },
      { label: 'Latitude out of range (no answer)', values: { point: '91 0', precision: '1' } },
    ],
    run({ point, precision }) {
      const [lat, lon] = point, frames = [];
      const cols = ['Bit', 'Axis', 'Low', 'High', 'Middle', 'Bit value'], rows = [];
      const snap = (line, note, hl) => frames.push({ line, note, ...T(cols, rows.map((r) => r.slice()), hl || {}) });
      if (lat < -90 || lat > 90) {
        snap(0, `Latitude ${lat} is outside -90 to 90, so there is no answer.`);
        snap(5, 'Stopped: no answer.');
        return { frames, result: null };
      }
      snap(0, 'Start with the whole map: longitude -180 to 180, latitude -90 to 90.');
      const lonR = [-180, 180], latR = [-90, 90], bits = [];
      const chars = [];
      for (let i = 0; i < 5 * precision; i++) {
        const isLon = i % 2 === 0, R = isLon ? lonR : latR, v = isLon ? lon : lat;
        const low = R[0], high = R[1], mid = (low + high) / 2, bit = v >= mid ? 1 : 0;
        if (bit) R[0] = mid; else R[1] = mid;
        bits.push(bit);
        rows.push([i + 1, isLon ? 'longitude' : 'latitude', low, high, mid, bit]);
        snap(isLon ? 2 : 3, `${isLon ? 'Longitude' : 'Latitude'} ${v} vs middle ${mid}: bit ${bit}.`, { [`${rows.length - 1},5`]: bit ? 'write' : 'compare' });
        if (bits.length % 5 === 0) {
          let val = 0;
          for (const b of bits.slice(-5)) val = val * 2 + b;
          chars.push(B32[val]);
          snap(5, `Five bits make the character "${B32[val]}". Hash so far: ${chars.join('')}.`);
        }
      }
      snap(6, `Done. Hash ${chars.join('')}: the point lies in the box longitude ${lonR[0]} to ${lonR[1]}, latitude ${latR[0]} to ${latR[1]}.`);
      return { frames, result: { hash: chars.join(''), bits: bits.join(''), lat: latR.slice(), lon: lonR.slice() } };
    },
    gen(r) {
      return { point: [Math.round((r() * 180 - 90) * 100) / 100, Math.round((r() * 360 - 180) * 100) / 100], precision: 1 + Math.floor(r() * 6) };
    },
    tests: [
      { input: { point: [0, 0], precision: 1 }, expect: { hash: 's', bits: '11000', lat: [0, 45], lon: [0, 45] } },
      { input: { point: [0, 0], precision: 2 }, expect: { hash: 's0', bits: '1100000000', lat: [0, 5.625], lon: [0, 11.25] } },
      { input: { point: [-90, -180], precision: 1 }, expect: { hash: '0', bits: '00000', lat: [-90, -45], lon: [-180, -135] } },
      { input: { point: [90, 180], precision: 1 }, expect: { hash: 'z', bits: '11111', lat: [45, 90], lon: [135, 180] } },
      { input: { point: [91, 0], precision: 1 }, expect: null },
    ],
  });

  /* ---------- tree: quadtree insertion and splitting ---------- */
  A.add({
    id: 'quadtree-split', name: 'Quadtree insertion and splitting for locations', domain: 'swe', skill: 'swe.design', view: 'tree', family: 'Location indexing',
    summary: 'A quadtree divides a square into four quadrants, and splits a quadrant into four again whenever it holds more points than its capacity, up to a depth limit. A point is found by walking down from the root to the leaf whose square contains it. Dense areas get small boxes while empty areas stay large, which suits locations. This lab uses a 16 by 16 square with whole-number points, so every box edge is exact.',
    complexity: [['Insert', 'O(depth) to find the leaf, plus splits'], ['Space', 'O(points + splits × 4)'], ['Guarantee', 'each leaf holds at most capacity points, unless it is at the depth limit'], ['Simplified here', 'whole-number coordinates 0 to 15, quadrant order NW, NE, SW, SE']],
    legend: { compare: 'walked through', write: 'point added', pivot: 'split' },
    code: ['start with one empty leaf covering the whole square', 'to insert point p: walk down to the leaf whose square contains p', '  add p to that leaf', '  if the leaf is over capacity and above the depth limit:', '    split into four quadrants and create the leaves that get points', '    move each point into the quadrant that contains it', '    repeat for any child that is still over capacity', 'done: each leaf holds at most capacity points, or sits at the depth limit'],
    inputs: [
      { key: 'capacity', label: 'Capacity (points per leaf)', type: 'int', default: '2', lo: 1, hi: 4 },
      { key: 'depth', label: 'Depth limit', type: 'int', default: '3', lo: 1, hi: 4 },
      { key: 'points', label: 'Points as x,y (0 to 15, space separated)', type: 'text', default: '2,3 12,5 3,4 13,14 2,6', max: 60 },
    ],
    presets: [
      { label: 'Duplicate points stop at the depth limit', values: { capacity: '1', depth: '4', points: '3,3 3,3' } },
      { label: 'Capacity one, depth one', values: { capacity: '1', depth: '1', points: '1,1 2,2' } },
      { label: 'Point outside the square (no answer)', values: { capacity: '2', depth: '3', points: '16,0' } },
    ],
    run({ capacity, depth, points }) {
      const frames = [], pts = [];
      for (const t of toks(points)) {
        const m = /^(\d{1,2}),(\d{1,2})$/.exec(t);
        if (!m || +m[1] > 15 || +m[2] > 15) {
          frames.push({ line: 0, note: `"${t}" is not a point. Write x,y with whole numbers from 0 to 15.`, view: 'tree', root: 'n0', nodes: [{ id: 'n0', label: 'root', children: [] }], hl: {} });
          frames.push({ line: 7, note: 'Stopped: no answer.', view: 'tree', root: 'n0', nodes: [{ id: 'n0', label: 'root', children: [] }], hl: {} });
          return { frames, result: null };
        }
        pts.push([+m[1], +m[2]]);
      }
      const nodes = {};
      let cnt = 0;
      const mk = (x0, y0, size, d) => { const id = 'n' + cnt++; nodes[id] = { id, x0, y0, size, d, pts: [], kids: null }; return id; };
      const root = mk(0, 0, 16, 0);
      const quad = (nd, p) => { const half = nd.size / 2; return (p[0] >= nd.x0 + half ? 1 : 0) + (p[1] >= nd.y0 + half ? 2 : 0); };
      const origin = (nd, qi) => { const half = nd.size / 2; return [nd.x0 + (qi & 1) * half, nd.y0 + (qi >> 1) * half]; };
      const view = (hl) => ({
        view: 'tree', root,
        nodes: Object.values(nodes).map((nd) => ({
          id: nd.id,
          label: nd.kids ? 'split' : `${nd.pts.length} pt${nd.pts.length === 1 ? '' : 's'}`,
          children: nd.kids ? nd.kids.slice() : [],
          note: `${nd.x0},${nd.y0} · ${nd.size}`,
          edgeLabels: nd.kids ? ['NW', 'NE', 'SW', 'SE'] : undefined,
        })),
        hl: hl || {},
      });
      const put = (line, note, hl) => frames.push(Object.assign({ line, note }, view(hl)));
      const maybeSplit = (id) => {
        const nd = nodes[id];
        if (nd.kids || nd.pts.length <= capacity || nd.d >= depth) return;
        nd.kids = [null, null, null, null];
        const half = nd.size / 2;
        for (const p of nd.pts) {
          const q = quad(nd, p);
          if (nd.kids[q] === null) { const [x0, y0] = origin(nd, q); nd.kids[q] = mk(x0, y0, half, nd.d + 1); }
          nodes[nd.kids[q]].pts.push(p);
        }
        nd.pts = [];
        put(4, `${id} holds more than ${capacity} point(s), so it splits into four quadrants and each point moves to its quadrant.`, { [id]: 'pivot' });
        nd.kids.forEach((c) => { if (c) maybeSplit(c); });
      };
      put(0, `Start with one empty leaf covering the whole 16 × 16 square. Capacity ${capacity}, depth limit ${depth}.`, { [root]: 'compare' });
      for (const p of pts) {
        let cur = root;
        const path = [root];
        while (nodes[cur].kids) {
          const q = quad(nodes[cur], p);
          let nx = nodes[cur].kids[q];
          if (nx === null) { const [x0, y0] = origin(nodes[cur], q); nx = mk(x0, y0, nodes[cur].size / 2, nodes[cur].d + 1); nodes[cur].kids[q] = nx; }
          cur = nx; path.push(cur);
        }
        const hlPath = {};
        path.forEach((x) => { hlPath[x] = 'compare'; });
        put(1, `Walk down to the leaf that contains (${p[0]}, ${p[1]}).`, hlPath);
        nodes[cur].pts.push(p);
        put(2, `Add (${p[0]}, ${p[1]}) to ${cur}. It now holds ${nodes[cur].pts.length} point(s).`, { [cur]: 'write' });
        maybeSplit(cur);
      }
      const leaves = [];
      let maxD = 0;
      const walk = (id) => {
        const nd = nodes[id];
        if (!nd.kids) { leaves.push([nd.x0, nd.y0, nd.size, nd.pts.map((q) => q.slice())]); maxD = Math.max(maxD, nd.d); }
        else nd.kids.forEach((c) => { if (c) walk(c); });
      };
      walk(root);
      put(7, `Done. ${leaves.length} leaf(ves), deepest at depth ${maxD}.`, {});
      return { frames, result: { leaves, max_depth: maxD } };
    },
    gen(r) {
      const k = Math.floor(r() * 7), parts = [];
      for (let i = 0; i < k; i++) parts.push(Math.floor(r() * 16) + ',' + Math.floor(r() * 16));
      return { capacity: 1 + Math.floor(r() * 3), depth: 1 + Math.floor(r() * 3), points: parts.join(' ') };
    },
    tests: [
      { input: { capacity: 2, depth: 3, points: '' }, expect: { leaves: [[0, 0, 16, []]], max_depth: 0 } },
      { input: { capacity: 1, depth: 1, points: '1,1 2,2' }, expect: { leaves: [[0, 0, 8, [[1, 1], [2, 2]]]], max_depth: 1 } },
      { input: { capacity: 1, depth: 4, points: '3,3 3,3' }, expect: { leaves: [[3, 3, 1, [[3, 3], [3, 3]]]], max_depth: 4 } },
      { input: { capacity: 2, depth: 3, points: '16,0' }, expect: null },
      { input: { capacity: 2, depth: 3, points: '3' }, expect: null },
    ],
  });

  /* ---------- table: grow-only counter CRDT ---------- */
  A.add({
    id: 'g-counter-crdt', name: 'Grow-only counter CRDT merge', domain: 'swe', skill: 'swe.design', view: 'table', family: 'Replicated data types',
    summary: 'A grow-only counter lets each replica increment only its own entry, and merges two copies by taking the larger value of every entry. Because a maximum does not depend on order, merges can happen in any order, and repeating one changes nothing. The counter value is the sum of the entries. Replicas can count while offline and still agree once they exchange states, which is why this is a conflict-free replicated data type.',
    complexity: [['Increment', 'O(1)'], ['Merge', 'O(replicas)'], ['Space', 'O(replicas) per copy'], ['Simplified here', 'three replica names A to C, state-based merge']],
    legend: { write: 'own increment', compare: 'entry compared' },
    code: ['each replica keeps one count per replica: increments it has seen', 'increment: a replica changes only its own entry', 'merge X with Y: for each replica, keep the larger of the two counts', 'the value is the sum of all counts', 'merge order does not matter: the result is the same either way', 'done: each replica value'],
    inputs: [{ key: 'ops', label: 'Operations: X+n increment, X<Y merge Y into X', type: 'text', default: 'A+3 B+2 A<B B+1 B<A', max: 40 }],
    presets: [
      { label: 'Merge carries the other count', values: { ops: 'A+1 B<A' } },
      { label: 'Repeated merge changes nothing', values: { ops: 'A+2 B+1 A<B A<B' } },
      { label: 'Self merge (no answer)', values: { ops: 'A<A' } },
    ],
    run({ ops }) {
      const frames = [], parsed = [];
      for (const t of toks(ops)) {
        let m;
        if ((m = /^([A-C])\+([1-9]\d*)$/.exec(t))) parsed.push({ type: 'inc', x: m[1], n: +m[2] });
        else if ((m = /^([A-C])<([A-C])$/.exec(t)) && m[1] !== m[2]) parsed.push({ type: 'merge', x: m[1], y: m[2] });
        else {
          frames.push({ line: 0, note: `"${t}" is not an operation. Write X+n (n at least 1) or X<Y with different letters.`, ...T(['state'], [], {}) });
          frames.push({ line: 5, note: 'Stopped: no answer.', ...T(['state'], [], {}) });
          return { frames, result: null };
        }
      }
      const reps = [...new Set(parsed.flatMap((p) => (p.type === 'inc' ? [p.x] : [p.x, p.y])))].sort();
      const vec = {};
      reps.forEach((x) => { vec[x] = {}; reps.forEach((y) => { vec[x][y] = 0; }); });
      const rowsOf = () => reps.map((x) => reps.map((y) => vec[x][y]));
      const snap = (line, note, hl) => frames.push({ line, note, ...T(reps, rowsOf(), hl || {}), rowLabels: reps, corner: 'state' });
      snap(0, reps.length ? `Each replica starts with all counts at 0. Replicas: ${reps.join(', ')}.` : 'No replicas are used, so the value is empty.');
      for (const p of parsed) {
        if (p.type === 'inc') {
          vec[p.x][p.x] += p.n;
          snap(1, `${p.x} adds ${p.n} to its own count.`, { [`${reps.indexOf(p.x)},${reps.indexOf(p.x)}`]: 'write' });
        } else {
          snap(2, `${p.x} merges in the state of ${p.y}: for each replica it keeps the larger count.`);
          for (const r of reps) {
            const a = vec[p.x][r], b = vec[p.y][r], m = Math.max(a, b);
            vec[p.x][r] = m;
            snap(2, `${p.x}'s count for ${r}: max(${a}, ${b}) = ${m}.`, { [`${reps.indexOf(p.x)},${reps.indexOf(r)}`]: 'compare' });
          }
        }
      }
      const states = {}, values = {};
      reps.forEach((x) => { states[x] = { ...vec[x] }; values[x] = reps.reduce((s, y) => s + vec[x][y], 0); });
      snap(5, reps.length ? `Done. Values: ${reps.map((x) => `${x}=${values[x]}`).join(', ')}.` : 'Done.');
      return { frames, result: { states, values } };
    },
    gen(r) {
      const k = Math.floor(r() * 7), out = [];
      for (let i = 0; i < k; i++) {
        const x = 'ABC'[Math.floor(r() * 3)];
        if (r() < 0.6) out.push(x + '+' + (1 + Math.floor(r() * 3)));
        else { let y = 'ABC'[Math.floor(r() * 3)]; if (y === x) y = 'ABC'[('ABC'.indexOf(x) + 1) % 3]; out.push(x + '<' + y); }
      }
      return { ops: out.join(' ') };
    },
    tests: [
      { input: { ops: 'A+1 A+2' }, expect: { states: { A: { A: 3 } }, values: { A: 3 } } },
      { input: { ops: 'A+1 B<A' }, expect: { states: { A: { A: 1, B: 0 }, B: { A: 1, B: 0 } }, values: { A: 1, B: 1 } } },
      { input: { ops: '' }, expect: { states: {}, values: {} } },
      { input: { ops: 'A<A' }, expect: null },
      { input: { ops: 'A+0' }, expect: null },
    ],
  });

  /* ---------- table: HyperLogLog distinct counting ---------- */
  A.add({
    id: 'hyperloglog-lite', name: 'Counting distinct users with HyperLogLog (small registers)', domain: 'swe', skill: 'swe.design', view: 'table', family: 'Approximate counting',
    summary: 'HyperLogLog estimates how many distinct items it has seen while storing only a few small registers. Each item is hashed; the first p bits of the hash pick a register, and the register keeps the largest position of the first 1 bit found in the rest of the hash. A harmonic mean of the registers, scaled by a constant, gives the estimate. This lab uses few registers, so the small-range correction is visible, and its estimates are rough; with more registers they become much closer. Typical standard error is about 1.04 divided by the square root of the register count.',
    complexity: [['Add an item', 'O(1)'], ['Estimate', 'O(registers)'], ['Space', 'O(registers × small bits)'], ['Simplified here', 'fixed hash, 2 to 4 index bits, linear-counting correction below 2.5 × m']],
    legend: { write: 'register raised', compare: 'checked' },
    code: ['there are m = 2^p registers, all 0', 'for each item: hash it to 32 bits', '  the first p bits choose a register', '  rho = position of the first 1 bit in the other bits; keep the largest rho', 'estimate = alpha × m² / sum(2^-register)', 'if the estimate is at most 2.5 × m and some registers are 0: use m × ln(m / zeros)', 'done: the estimate, rounded to 2 decimals'],
    inputs: [
      { key: 'items', label: 'Items seen (space separated)', type: 'text', default: 'ann ben cara ann dan erin fay gus ben hal', max: 60 },
      { key: 'p', label: 'Index bits p (registers = 2^p)', type: 'int', default: '3', lo: 2, hi: 4 },
    ],
    presets: [
      { label: 'Repeats do not add registers', values: { items: 'a a a', p: '2' } },
      { label: 'No items: small-range correction gives 0', values: { items: '', p: '2' } },
      { label: 'Many distinct names', values: { items: 'ann ben cara dan erin fay gus hal ivy jo kim lee', p: '4' } },
    ],
    run({ items, p }) {
      const m = 1 << p, w = 32 - p, regs = Array(m).fill(0), frames = [];
      const list = toks(items);
      if (list.some((x) => !NAME.test(x))) {
        frames.push({ line: 0, note: 'Items must be letters or digits only, separated by spaces.', ...T(['R0'], [], {}) });
        frames.push({ line: 6, note: 'Stopped: no answer.', ...T(['R0'], [], {}) });
        return { frames, result: null };
      }
      const cols = Array.from({ length: m }, (_, i) => 'R' + i);
      const snap = (line, note, hl) => frames.push({ line, note, ...T(cols, [regs.slice()], hl || {}) });
      snap(0, `There are ${m} registers, all 0.`);
      for (const x of list) {
        const h = hash32(x), idx = h >>> w, rest = h % (2 ** w), rho = w - bitLen(rest) + 1;
        const before = regs[idx];
        regs[idx] = Math.max(regs[idx], rho);
        snap(3, `${x}: hash ${h.toString(16)}, register ${idx}, rho ${rho}. The register ${before === regs[idx] ? 'keeps' : 'rises to'} ${regs[idx]}.`, { [`0,${idx}`]: before === regs[idx] ? 'compare' : 'write' });
      }
      const alpha = 0.7213 / (1 + 1.079 / m);
      let Z = 0;
      regs.forEach((r) => { Z += 2 ** -r; });
      let E = (alpha * m * m) / Z;
      snap(4, `Raw estimate: ${E.toFixed(3)}.`);
      const zeros = regs.filter((r) => r === 0).length;
      if (E <= 2.5 * m && zeros > 0) {
        E = m * Math.log(m / zeros);
        snap(5, `The raw estimate is small and ${zeros} register(s) are 0, so use m × ln(m / zeros) = ${E.toFixed(3)}.`);
      }
      const estimate = r2(E);
      snap(6, `Done. Estimated distinct items: ${estimate}.`);
      return { frames, result: { registers: regs.slice(), estimate } };
    },
    gen(r) {
      const k = Math.floor(r() * 11), out = [];
      for (let i = 0; i < k; i++) out.push('abcdefgh'[Math.floor(r() * 8)]);
      return { items: out.join(' '), p: 2 + Math.floor(r() * 3) };
    },
    tests: [
      { input: { items: '', p: 2 }, expect: { registers: [0, 0, 0, 0], estimate: 0 } },
      { input: { items: 'a a a', p: 2 }, expect: { registers: [2, 0, 0, 0], estimate: 1.15 } },
      { input: { items: 'a', p: 2 }, expect: { registers: [2, 0, 0, 0], estimate: 1.15 } },
      { input: { items: 'a!', p: 2 }, expect: null },
    ],
  });

  /* ---------- array: bounded queue with backpressure and load shedding ---------- */
  A.add({
    id: 'backpressure-queue', name: 'Bounded queue with backpressure and load shedding', domain: 'swe', skill: 'swe.design', view: 'array', family: 'Flow control',
    summary: 'A bounded queue has a fixed number of slots. When producers send faster than the consumer can keep up, the queue must either push back or throw items away. With shed, a new item is dropped when the queue is full, so the producer never waits but data is lost. With block, the producer keeps the item waiting until a slot frees, which slows it down instead. The lab counts consumed, dropped and waiting items for each tick of arrivals and service.',
    complexity: [['Enqueue or drop', 'O(1)'], ['Space', 'O(capacity + waiting items)'], ['Shed', 'loses items under overload'], ['Block', 'no loss, but latency grows and the producer waits']],
    legend: { write: 'enqueued', removed: 'dropped' },
    code: ['the queue has a fixed number of slots', 'each tick, new items arrive:', '  shed: if the queue is full, drop the new item', '  block: keep the new item waiting until a slot frees (back pressure)', 'the consumer removes up to service items from the front', 'record the queue length after the tick', 'done: consumed, dropped and still waiting items'],
    inputs: [
      { key: 'capacity', label: 'Queue slots', type: 'int', default: '3', lo: 1, hi: 6 },
      { key: 'policy', label: 'When full', type: 'choice', options: [['shed', 'Shed: drop new items'], ['block', 'Block: producer waits']], default: 'shed' },
      { key: 'service', label: 'Items the consumer takes per tick', type: 'int', default: '1', lo: 0, hi: 3 },
      { key: 'arrivals', label: 'New items per tick (space separated)', type: 'numbers', default: '3 1 0 2 0 0', max: 12, int: true, lo: 0, hi: 4 },
    ],
    presets: [
      { label: 'Shed drops what does not fit', values: { capacity: '1', policy: 'shed', service: '0', arrivals: '2 1' } },
      { label: 'Block keeps the producer waiting', values: { capacity: '1', policy: 'block', service: '0', arrivals: '2 1' } },
      { label: 'Consumer keeps up with the burst', values: { capacity: '2', policy: 'shed', service: '2', arrivals: '1 1' } },
    ],
    run({ capacity, policy, service, arrivals }) {
      const frames = [], queue = [], waiting = [], consumed = [], dropped = [], qafter = [];
      let nextId = 1;
      const slots = () => Array.from({ length: capacity }, (_, i) => (i < queue.length ? queue[i] : null));
      const state = (hl) => ({ view: 'array', rows: [{ label: 'Queue', cells: slots(), hl: hl || {} }, { label: 'Waiting', cells: waiting.slice(), idx: false }], side: [{ label: 'Consumed', items: consumed.slice() }, { label: 'Dropped', items: dropped.slice() }] });
      frames.push(Object.assign({ line: 0, note: `Queue with ${capacity} slot(s). ${policy === 'shed' ? 'When full, new items are dropped.' : 'When full, producers wait.'} The consumer takes ${service} per tick.` }, state()));
      arrivals.forEach((a, t) => {
        const ids = [];
        for (let k = 0; k < a; k++) ids.push(nextId++);
        const hl = {};
        if (policy === 'shed') {
          for (const id of ids) {
            if (queue.length < capacity) { queue.push(id); hl[queue.length - 1] = 'write'; }
            else dropped.push(id);
          }
        } else {
          waiting.push(...ids);
          while (waiting.length && queue.length < capacity) { queue.push(waiting.shift()); hl[queue.length - 1] = 'write'; }
        }
        const note = ids.length ? `Tick ${t}: ${ids.length} item(s) arrive (${ids.join(', ')}). ${policy === 'shed' ? (dropped.length ? 'Items that did not fit are dropped.' : 'All fit.') : 'Items that do not fit wait.'}` : `Tick ${t}: nothing arrives.`;
        frames.push(Object.assign({ line: policy === 'shed' ? 2 : 3, note }, state(hl)));
        const took = [];
        while (took.length < service && queue.length) took.push(queue.shift());
        consumed.push(...took);
        qafter.push(queue.length);
        frames.push(Object.assign({ line: 4, note: took.length ? `The consumer takes ${took.join(', ')} from the front.` : 'The consumer takes nothing this tick.' }, state()));
      });
      frames.push(Object.assign({ line: 6, note: `Done. Consumed ${consumed.length}, dropped ${dropped.length}, still waiting ${waiting.length}.` }, state()));
      return { frames, result: { consumed, dropped, waiting: waiting.length, queue_after: qafter } };
    },
    gen(r) {
      const k = Math.floor(r() * 9), arr = [];
      for (let i = 0; i < k; i++) arr.push(Math.floor(r() * 4));
      return { capacity: 1 + Math.floor(r() * 4), policy: r() < 0.5 ? 'shed' : 'block', service: Math.floor(r() * 3), arrivals: arr };
    },
    tests: [
      { input: { capacity: 1, policy: 'shed', service: 0, arrivals: [2, 1] }, expect: { consumed: [], dropped: [2, 3], waiting: 0, queue_after: [1, 1] } },
      { input: { capacity: 1, policy: 'block', service: 0, arrivals: [2, 1] }, expect: { consumed: [], dropped: [], waiting: 2, queue_after: [1, 1] } },
      { input: { capacity: 2, policy: 'shed', service: 2, arrivals: [1, 1] }, expect: { consumed: [1, 2], dropped: [], waiting: 0, queue_after: [0, 0] } },
      { input: { capacity: 1, policy: 'block', service: 1, arrivals: [2, 0] }, expect: { consumed: [1, 2], dropped: [], waiting: 0, queue_after: [0, 0] } },
      { input: { capacity: 2, policy: 'shed', service: 1, arrivals: [] }, expect: { consumed: [], dropped: [], waiting: 0, queue_after: [] } },
    ],
  });

})();

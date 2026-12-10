/* Algorithm Lab: network protocols (group net-protocols).
   Every simulation is deterministic. Loss, timeouts, cwnd events and backoff draws are explicit inputs.
   The contract for each entry is in docs/algo_specs/net-protocols.md. */
(function () {
  'use strict';
  const A = (typeof window !== 'undefined' ? window : globalThis).NXALGO;
  const { H } = A;

  /* ---------- shared helpers ---------- */
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const items = (s) => String(s == null ? '' : s).split(',').map((p) => p.trim()).filter(Boolean);
  const pairKey = (u, v) => (u < v ? `${u}|${v}` : `${v}|${u}`);
  const splitKey = (k) => k.split('|');
  const ri = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
  const NAMES = 'ABCDE'.split('');
  const subset = (r, n) => { const out = []; for (let i = 0; i < n; i++) if (r() < 0.4) out.push(i); return out; };

  // cost of each undirected link, keyed by pairKey; repeated pairs keep the lower cost; self-loops ignored
  function weightsOf(edges) {
    const W = {};
    edges.forEach(([u, v, w]) => {
      if (u === v) return;
      if (!(w >= 1) || Math.floor(w) !== w) throw new Error('each cost must be a whole number of at least 1');
      const k = pairKey(u, v);
      if (W[k] == null || w < W[k]) W[k] = w;
    });
    return W;
  }
  function neighboursOf(nodes, W) {
    const nb = {};
    nodes.forEach((x) => { nb[x] = []; });
    Object.keys(W).forEach((k) => { const [u, v] = splitKey(k); nb[u].push(v); nb[v].push(u); });
    Object.values(nb).forEach((l) => l.sort());
    return nb;
  }
  const linkList = (W) => Object.keys(W).map((k) => { const [u, v] = splitKey(k); return [u, v, W[k]]; })
    .sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : x[1] < y[1] ? -1 : x[1] > y[1] ? 1 : 0));
  function gstate(nodes, E, line, note, opts) {
    return Object.assign({ line, note, view: 'graph', nodes: nodes.map((id) => ({ id })), edges: E, weighted: true, nodeHl: {}, edgeHl: {}, nodeLabel: {} }, opts);
  }

  /* ---------- 1. distance-vector routing ---------- */
  function dvRun(edges) {
    const W = weightsOf(edges);
    const nodes = H.nodesOf(edges);
    const nb = neighboursOf(nodes, W);
    const cost = (x, v) => W[pairKey(x, v)];
    const frames = [];
    const cellText = (x, d, e) => (x === d ? '-' : e.c == null ? '∞' : `${e.c} via ${e.h}`);
    const tableOf = (T, hl) => ({
      view: 'table', cols: nodes.slice(), rowLabels: nodes.slice(), corner: 'from \\ to',
      rows: nodes.map((x) => nodes.map((d) => cellText(x, d, T[x][d]))), hl,
    });
    let T = {};
    nodes.forEach((x) => { T[x] = {}; nodes.forEach((d) => { T[x][d] = d === x ? { c: 0, h: x } : { c: null, h: null }; }); });
    nodes.forEach((x) => nb[x].forEach((v) => { T[x][v] = { c: cost(x, v), h: v }; }));
    frames.push(Object.assign({ line: 0, note: 'Each router knows only its own links: 0 to itself, the link cost to each neighbour, and ∞ (unknown) for the rest.' }, tableOf(T, {})));
    let rounds = 0;
    for (let r = 1; r < 1000; r++) {
      const prev = T;
      const cur = clone(prev);
      nodes.forEach((x, i) => {
        const row = {};
        nodes.forEach((d) => {
          if (d === x) { row[d] = { c: 0, h: x }; return; }
          let best = null;
          nb[x].forEach((v) => {
            const pv = prev[v][d];
            if (pv.c == null) return;
            const cand = cost(x, v) + pv.c;
            if (best == null || cand < best.c) best = { c: cand, h: v };
          });
          row[d] = best || { c: null, h: null };
        });
        const hl = {};
        nodes.forEach((d, j) => { if (JSON.stringify(row[d]) !== JSON.stringify(prev[x][d])) hl[`${i},${j}`] = 'write'; });
        cur[x] = row;
        frames.push(Object.assign({ line: 3, note: `Round ${r}: ${x} recomputes its row from its neighbours' tables of the last round. Changed cells are lit. Other rows still show the last round.` }, tableOf(cur, hl)));
      });
      if (JSON.stringify(cur) === JSON.stringify(prev)) {
        frames.push(Object.assign({ line: 5, note: `Round ${r} changed nothing, so every router has converged. The last changing round was round ${rounds}.` }, tableOf(cur, {})));
        break;
      }
      rounds = r;
      T = cur;
    }
    const tables = {};
    nodes.forEach((x) => {
      tables[x] = {};
      nodes.forEach((d) => { if (d !== x) tables[x][d] = T[x][d].c == null ? [null, null] : [T[x][d].c, T[x][d].h]; });
    });
    if (frames.length < 2) frames.push(Object.assign({ line: 5, note: 'No links, so there is nothing to exchange.' }, tableOf(T, {})));
    return { frames, result: { rounds, tables } };
  }

  /* ---------- 2. link-state routing (Dijkstra) ---------- */
  function lsRun(edges, root) {
    const W = weightsOf(edges);
    const nodes = H.nodesOf(edges);
    const nb = neighboursOf(nodes, W);
    const E = linkList(W);
    const frames = [];
    if (!nodes.includes(root)) {
      frames.push(gstate(nodes, E, -1, `"${root}" is not a router in this network, so there is no table to build.`));
      frames.push(gstate(nodes, E, -1, 'Nothing was computed. The table is empty.'));
      return { frames, result: {} };
    }
    const dist = {}, first = {}, parent = {}, settled = {}, order = [];
    dist[root] = 0; first[root] = null;
    const hlNow = (cur) => {
      const h = {};
      nodes.forEach((x) => { if (settled[x]) h[x] = 'visited'; else if (dist[x] != null) h[x] = 'frontier'; });
      if (cur) h[cur] = 'active';
      return h;
    };
    const treeHl = () => {
      const eh = {};
      Object.keys(parent).forEach((v) => { if (settled[v]) eh[H.ek(parent[v], v, false)] = 'path'; });
      return eh;
    };
    const state = (line, note, cur) => {
      const nodeLabel = {};
      nodes.forEach((x) => { if (dist[x] != null) nodeLabel[x] = `d=${dist[x]}`; });
      return gstate(nodes, E, line, note, { nodeHl: hlNow(cur), edgeHl: treeHl(), nodeLabel, side: [{ label: 'Settled (in order)', items: order.slice() }] });
    };
    frames.push(state(0, `${root} is the router building the table. Its distance to itself is 0; every other router is unknown.`, null));
    for (;;) {
      let u = null;
      for (const x of nodes) if (!settled[x] && dist[x] != null && (u == null || dist[x] < dist[u])) u = x;
      if (u == null) break;
      settled[u] = true; order.push(u);
      frames.push(state(2, `Settle ${u} at distance ${dist[u]}. Costs are never negative, so no unexplored path can beat this distance. It is final.`, u));
      for (const v of nb[u]) {
        if (settled[v]) continue;
        const nd = dist[u] + W[pairKey(u, v)];
        if (dist[v] == null || nd < dist[v]) {
          dist[v] = nd; parent[v] = u; first[v] = u === root ? v : first[u];
          frames.push(state(5, `${u} offers ${v} the distance ${nd}, which is better, so ${v} takes it. First hop: ${first[v]}.`, u));
        } else {
          frames.push(state(5, `${u} offers ${v} the distance ${nd}, which is not better than ${dist[v]}, so nothing changes.`, u));
        }
      }
    }
    const table = {};
    order.forEach((v) => { if (v !== root) table[v] = [dist[v], first[v]]; });
    frames.push(state(6, `Done. The table lists the cost and first hop for each router that can be reached from ${root}.`, null));
    return { frames, result: table };
  }

  /* ---------- ARQ family: shared logger and simulators ---------- */
  const ARQ_COLS = ['Time', 'Sender', 'Network', 'Receiver'];
  function arqLog() {
    const rows = [], frames = [];
    let curT = null;
    const copy = () => rows.map((x) => x.slice());
    return {
      frames,
      show(note, line, vars) { frames.push({ line, note, view: 'table', cols: ARQ_COLS, rows: copy(), hl: {}, vars: Object.assign({}, vars) }); },
      ev(t, col, text, kind, line, note, vars) {
        if (curT !== t) { rows.push([String(t), '', '', '']); curT = t; }
        const r = rows.length - 1;
        rows[r][col] = rows[r][col] ? `${rows[r][col]}; ${text}` : text;
        frames.push({ line, note, view: 'table', cols: ARQ_COLS, rows: copy(), hl: { [`${r},${col}`]: kind }, vars: Object.assign({}, vars) });
      },
    };
  }
  function checkArq(N, TO) {
    if (!(N >= 0)) throw new Error('the number of frames cannot be negative');
    if (TO < 3) throw new Error('the timeout must be at least 3 ticks, because a round trip takes 2');
  }

  // Go-Back-N with window W. Stop-and-wait is this simulator with W = 1.
  function gbn(N, W, TO, loseData, loseAck, L, lab) {
    checkArq(N, TO);
    const lg = arqLog();
    let base = 0, next = 0, expected = 0, timer = null, tx = 0, re = 0, finish = null, dataQ = [], ackQ = [];
    const sent = [], arrived = [];
    const st = () => ({ base, next, expected, timer: timer == null ? 'off' : timer });
    lg.show(`Start: the sender may have up to ${W} unACKed frame${W === 1 ? '' : 's'} at once. The timer is off until something is outstanding.`, L.init, st());
    if (N === 0) {
      lg.show('No frames to send, so the transfer is finished at once.', L.done, st());
      return { finish: 0, transmissions: 0, retransmissions: 0, frames: lg.frames };
    }
    for (let t = 0; finish === null; t++) {
      if (t > 1000) throw new Error('the transfer did not finish');
      const acks = ackQ.filter((x) => x.at === t);
      ackQ = ackQ.filter((x) => x.at !== t);
      for (const a of acks) {
        if (a.k > base) {
          base = a.k;
          timer = base === next ? null : t + TO;
          lg.ev(t, 1, `got ACK ${a.k}: base ${base}`, 'found', L.ack, `ACK ${a.k} means every frame below ${a.k} arrived, so the window slides to ${base}. ${timer == null ? 'Nothing is outstanding, so the timer stops.' : `Frames are still outstanding, so the timer restarts at tick ${timer}.`}`, st());
          if (base === N) { finish = t; break; }
        } else {
          lg.ev(t, 1, `got ACK ${a.k}: nothing new`, 'compare', L.ack, `ACK ${a.k} does not move the base, so it tells the sender nothing new.`, st());
        }
      }
      if (finish !== null) break;
      const arr = dataQ.filter((x) => x.at === t);
      dataQ = dataQ.filter((x) => x.at !== t);
      for (const d of arr) {
        const n = d.n, first = !arrived[n];
        arrived[n] = true;
        let text, kind, line, note;
        if (n === expected) {
          expected++; text = `${lab(n)} in order: deliver`; kind = 'done'; line = L.deliver;
          note = `The receiver was waiting for ${lab(n)}, so it delivers it and now expects ${expected}.`;
        } else if (n < expected) {
          text = `${lab(n)} duplicate: discard`; kind = 'compare'; line = L.discard;
          note = `${lab(n)} was delivered earlier, so it is thrown away. The receiver still sends an ACK so that the sender can move on.`;
        } else {
          text = `${lab(n)} out of order: discard`; kind = 'compare'; line = L.discard;
          note = `Go-Back-N keeps no buffer, so ${lab(n)} is thrown away even though it arrived intact. The sender has to resend it later.`;
        }
        const ack = expected, lost = first && loseAck.includes(n);
        lg.ev(t, 3, `${text}; ACK ${ack}`, kind, line, `${note} The ACK carries ${ack}, the next frame the receiver expects.`, st());
        if (lost) lg.ev(t, 2, `ACK ${ack} LOST`, 'miss', line, 'The ACK for the first arrival of this frame is lost on the way back. The sender will not hear it.', st());
        else ackQ.push({ at: t + 1, k: ack });
      }
      if (timer === t) {
        next = base;
        timer = t + TO;
        lg.ev(t, 1, `timeout: resend from ${lab(base)}`, 'pivot', L.timeout, `No ACK moved the base for ${TO} ticks. The sender cannot tell which frame was lost, so it goes back to ${lab(base)} and resends ${W === 1 ? 'only that frame, the one still unACKed' : 'everything from there'}.`, st());
      }
      while (next < base + W && next < N) {
        const n = next, again = sent[n] === true;
        sent[n] = true; tx++; if (again) re++;
        next++;
        if (timer === null) timer = t + TO;
        lg.ev(t, 1, `${again ? 'resend' : 'send'} ${lab(n)}`, 'active', L.send, again ? `${lab(n)} is sent again because the timer fired. Resending costs time, but it is how a loss is repaired.` : `Send ${lab(n)}. It is allowed because ${n} < ${base} + ${W}. If the timer is off, it starts now.`, st());
        if (!again && loseData.includes(n)) lg.ev(t, 2, `${lab(n)} LOST`, 'miss', L.send, `The first copy of ${lab(n)} is lost on the link. Nothing tells the receiver it is missing, so only the sender's timer can notice.`, st());
        else dataQ.push({ at: t + 1, n });
      }
    }
    lg.show(`Done: every frame is ACKed at tick ${finish}.`, L.done, st());
    return { finish, transmissions: tx, retransmissions: re, frames: lg.frames };
  }

  // Selective Repeat: one ACK and one timer per frame; the receiver buffers frames inside its window.
  function sr(N, W, TO, loseData, loseAck, L, lab) {
    checkArq(N, TO);
    const lg = arqLog();
    const acked = [], timers = [], sent = [], arrived = [], got = [];
    let sb = 0, sn = 0, rb = 0, tx = 0, re = 0, finish = null, dataQ = [], ackQ = [];
    const st = () => {
      const pend = [];
      for (let n = sb; n < sn; n++) if (!acked[n]) pend.push(`${lab(n)}@${timers[n]}`);
      return { sbase: sb, snext: sn, rbase: rb, timers: pend.length ? pend.join(' ') : 'none' };
    };
    const send = (n, t, timeout) => {
      const again = sent[n] === true;
      sent[n] = true; tx++; if (again) re++;
      timers[n] = t + TO;
      if (timeout) lg.ev(t, 1, `timeout: resend ${lab(n)}`, 'pivot', L.timeout, `${lab(n)} has its own timer, and it ran out with no ACK. Only this frame is resent; the others keep their timers.`, st());
      else lg.ev(t, 1, `send ${lab(n)}`, 'active', L.send, `Send ${lab(n)} and start its own timer.`, st());
      if (!again && loseData.includes(n)) lg.ev(t, 2, `${lab(n)} LOST`, 'miss', L.send, `The first copy of ${lab(n)} is lost on the link.`, st());
      else dataQ.push({ at: t + 1, n });
    };
    lg.show(`Start: up to ${W} frames may be unACKed. The receiver can buffer ${W} frames too. Each frame has its own timer.`, L.init, st());
    if (N === 0) {
      lg.show('No frames to send, so the transfer is finished at once.', L.done, st());
      return { finish: 0, transmissions: 0, retransmissions: 0, frames: lg.frames };
    }
    for (let t = 0; finish === null; t++) {
      if (t > 1000) throw new Error('the transfer did not finish');
      const acks = ackQ.filter((x) => x.at === t);
      ackQ = ackQ.filter((x) => x.at !== t);
      for (const a of acks) {
        const k = a.k;
        if (k >= sb && k < sn && !acked[k]) {
          acked[k] = true; timers[k] = null;
          while (sb < N && acked[sb]) sb++;
          lg.ev(t, 1, `got ACK ${k}: ${lab(k)} done`, 'found', L.ack, `Each frame has its own ACK, so only ${lab(k)} is marked done and its timer stops. The base slides past every done frame, to ${sb}.`, st());
          if (sb === N) { finish = t; break; }
        } else {
          lg.ev(t, 1, `got ACK ${k}: already done`, 'compare', L.ack, `${lab(k)} was already acknowledged, so this ACK is a duplicate and is ignored.`, st());
        }
      }
      if (finish !== null) break;
      const arr = dataQ.filter((x) => x.at === t);
      dataQ = dataQ.filter((x) => x.at !== t);
      for (const d of arr) {
        const n = d.n, first = !arrived[n];
        arrived[n] = true;
        let ack = null, text, kind, line, note;
        if (n >= rb && n < rb + W) {
          const before = rb;
          got[n] = true;
          while (got[rb]) rb++;
          ack = n; kind = 'done'; line = L.deliver;
          text = rb > before ? `${lab(n)} buffered; deliver up to ${lab(rb - 1)}` : `${lab(n)} buffered (waiting for ${lab(rb)})`;
          note = rb > before ? `${rb - before === 1 ? `Frame ${before} is` : `Frames ${before} to ${rb - 1} are`} now in order, so ${rb - before === 1 ? 'it is' : 'they are'} delivered. Selective Repeat buffers out-of-order frames instead of discarding them.` : `${lab(n)} is inside the receive window but is not next in line, so it is kept and ACKed on its own.`;
        } else if (n >= rb - W && n < rb) {
          ack = n; kind = 'compare'; line = L.discard;
          text = `${lab(n)} delivered before: ACK again`;
          note = `${lab(n)} is behind the receive window. It was delivered already, so only its ACK is repeated, in case the first ACK was lost.`;
        } else {
          kind = 'compare'; line = L.discard; text = `${lab(n)} outside the window: ignore`;
          note = `${lab(n)} is too far from the receive window to belong to it, so the receiver drops it without an ACK.`;
        }
        if (ack === null) { lg.ev(t, 3, text, kind, line, note, st()); continue; }
        lg.ev(t, 3, `${text}; ACK ${ack}`, kind, line, note, st());
        if (first && loseAck.includes(n)) lg.ev(t, 2, `ACK ${ack} LOST`, 'miss', line, 'The ACK for the first arrival is lost, so the sender will wait for the timer.', st());
        else ackQ.push({ at: t + 1, k: ack });
      }
      for (let n = sb; n < sn; n++) if (!acked[n] && timers[n] === t) send(n, t, true);
      while (sn < sb + W && sn < N) { const n = sn; sn++; send(n, t, false); }
    }
    lg.show(`Done: every frame is ACKed at tick ${finish}.`, L.done, st());
    return { finish, transmissions: tx, retransmissions: re, frames: lg.frames };
  }

  const GBN_LINES = { init: 0, ack: 2, deliver: 4, discard: 5, timeout: 6, send: 7, done: 8 };
  const SR_LINES = { init: 0, ack: 2, deliver: 5, discard: 6, timeout: 7, send: 8, done: 9 };
  const SNW_LINES = { init: 0, send: 1, ack: 2, timeout: 3, deliver: 4, discard: 4, done: 5 };
  const lab0 = (n) => `f${n}`;
  const labBit = (n) => `f${n} (bit ${n % 2})`;
  const arqInputs = (defWindow) => {
    const base = [
      { key: 'frames', label: 'Frames to send', type: 'int', default: '5', lo: 0, hi: 8 },
      { key: 'timeout', label: 'Timeout (ticks, at least 3)', type: 'int', default: '4', lo: 3, hi: 10 },
      { key: 'loseData', label: 'Frames whose first copy is lost', type: 'numbers', default: '1', max: 8, lo: 0, hi: 8, int: true },
      { key: 'loseAck', label: 'Frames whose first ACK is lost', type: 'numbers', default: '3', max: 8, lo: 0, hi: 8, int: true },
    ];
    if (defWindow) base.splice(1, 0, { key: 'window', label: 'Window size', type: 'int', default: '3', lo: 1, hi: 4 });
    return base;
  };
  const arqGen = (withWindow) => (r) => {
    const N = ri(r, 1, 5), TO = ri(r, 3, 5), o = { frames: N, timeout: TO, loseData: subset(r, N).slice(0, 2), loseAck: subset(r, N).slice(0, 2) };
    if (withWindow) o.window = ri(r, 1, 3);
    return o;
  };

  /* ---------- 3. stop-and-wait ARQ ---------- */
  const arqOut = (o) => ({ frames: o.frames, result: { finish: o.finish, transmissions: o.transmissions, retransmissions: o.retransmissions } });
  function snwRun({ frames, timeout, loseData, loseAck }) {
    return arqOut(gbn(frames, 1, timeout, loseData, loseAck, SNW_LINES, labBit));
  }

  /* ---------- 4. Go-Back-N ---------- */
  function gbnRun({ frames, window, timeout, loseData, loseAck }) {
    return arqOut(gbn(frames, window, timeout, loseData, loseAck, GBN_LINES, lab0));
  }

  /* ---------- 5. Selective Repeat ---------- */
  function srRun({ frames, window, timeout, loseData, loseAck }) {
    return arqOut(sr(frames, window, timeout, loseData, loseAck, SR_LINES, lab0));
  }

  /* ---------- 6. TCP congestion control (per-RTT model) ---------- */
  function tcpEvents(text) {
    const ev = {};
    items(text).forEach((it) => {
      const m = /^(\d+)\s+(dup|timeout)$/.exec(it);
      if (!m) throw new Error('write each loss as "5 dup" (3 duplicate ACKs) or "5 timeout"');
      const r = Number(m[1]);
      ev[r] = m[2] === 'timeout' || ev[r] === 'timeout' ? 'timeout' : 'dup';
    });
    return ev;
  }
  function tcpRun(R, ss0, text) {
    const ev = tcpEvents(text);
    const cols = ['Round', 'Phase', 'Window sent', 'ssthresh', 'What the loss rule does'];
    const rows = [], frames = [], windows = [], ssList = [];
    let cwnd = 1, ss = ss0, fr = false;
    frames.push({ line: 0, note: `Round 1 starts with cwnd = 1 segment and ssthresh = ${ss0}. One round is one round-trip time (RTT): the sender transmits cwnd segments and waits.`, view: 'table', cols, rows: [], hl: {} });
    for (let r = 1; r <= R; r++) {
      const phase = fr ? 'fast recovery' : cwnd < ss ? 'slow start' : 'congestion avoidance';
      const e = ev[r] || 'none';
      windows.push(cwnd); ssList.push(ss);
      let what, kind, line, note;
      if (e === 'timeout') {
        ss = Math.max(Math.floor(cwnd / 2), 2); cwnd = 1; fr = false;
        what = `timeout: ssthresh ${ss}, cwnd 1`; kind = 'pivot'; line = 2;
        note = `A timeout means the network is badly congested, so the sender drops back to cwnd 1 and slow start. ssthresh becomes half the window that was lost, but never below 2.`;
      } else if (e === 'dup' && !fr) {
        ss = Math.max(Math.floor(cwnd / 2), 2); cwnd = ss + 3; fr = true;
        what = `3 dup ACKs: ssthresh ${ss}, cwnd ${cwnd} (ssthresh + 3)`; kind = 'miss'; line = 3;
        note = `Three duplicate ACKs mean one segment was lost but later ones arrived. The sender halves the window and enters fast recovery at ssthresh + 3, rounding down. The 3 extra segments are the ones that caused the duplicate ACKs, so they have left the network and still count toward the window.`;
      } else if (fr) {
        what = e === 'dup' ? 'second loss signal not counted; recovery ends early' : `new ACK: cwnd = ssthresh ${ss}`;
        cwnd = ss; fr = false; kind = 'done'; line = 4;
        note = `A new ACK ends fast recovery. The window deflates to ssthresh, and the sender continues in congestion avoidance. In this lab recovery lasts exactly one round. RFC 5681 keeps it going until the data sent before the loss is acknowledged.`;
      } else if (cwnd < ss) {
        cwnd = Math.min(2 * cwnd, ss); what = `no loss: slow start, cwnd ${cwnd}`; kind = 'done'; line = 5;
        note = `With no loss, slow start doubles the window each RTT. This lab caps the window at ssthresh, so the switch to linear growth happens exactly there. Real TCP can overshoot ssthresh a little (RFC 5681).`;
      } else {
        cwnd = cwnd + 1; what = `no loss: congestion avoidance, cwnd ${cwnd}`; kind = 'done'; line = 6;
        note = `At or above ssthresh, the window grows by 1 segment per RTT. This additive increase probes for spare capacity slowly.`;
      }
      rows.push([String(r), phase, String(windows[r - 1]), String(ssList[r - 1]), what]);
      frames.push({ line, note: `Round ${r}. ${note}`, view: 'table', cols, rows: rows.map((x) => x.slice()), hl: { [`${rows.length - 1},4`]: kind } });
    }
    frames.push({ line: 7, note: `Done after ${R} RTTs. The window list shows the sawtooth: growth, then a cut at each loss.`, view: 'table', cols, rows: rows.map((x) => x.slice()), hl: {} });
    return { frames, result: { windows, ssthresh: ssList } };
  }

  /* ---------- 7. TCP handshake and teardown ---------- */
  const HS = {
    normal: [
      ['client', 'active open: send SYN', 'SYN', 'SYN_SENT', 'LISTEN'],
      ['server', 'receives SYN, sends SYN-ACK', 'SYN-ACK', 'SYN_SENT', 'SYN_RCVD'],
      ['client', 'receives SYN-ACK, sends ACK', 'ACK', 'ESTABLISHED', 'SYN_RCVD'],
      ['server', 'receives ACK', '-', 'ESTABLISHED', 'ESTABLISHED'],
      ['client', 'app closes: sends FIN', 'FIN', 'FIN_WAIT_1', 'ESTABLISHED'],
      ['server', 'receives FIN, sends ACK', 'ACK', 'FIN_WAIT_1', 'CLOSE_WAIT'],
      ['client', 'receives ACK', '-', 'FIN_WAIT_2', 'CLOSE_WAIT'],
      ['server', 'app closes: sends FIN', 'FIN', 'FIN_WAIT_2', 'LAST_ACK'],
      ['client', 'receives FIN, sends ACK', 'ACK', 'TIME_WAIT', 'LAST_ACK'],
      ['server', 'receives ACK', '-', 'TIME_WAIT', 'CLOSED'],
      ['client', 'TIME_WAIT timer (2 x maximum segment lifetime) expires', '-', 'CLOSED', 'CLOSED'],
    ],
    simultaneous: [
      ['client', 'active open: send SYN', 'SYN', 'SYN_SENT', 'LISTEN'],
      ['server', 'receives SYN, sends SYN-ACK', 'SYN-ACK', 'SYN_SENT', 'SYN_RCVD'],
      ['client', 'receives SYN-ACK, sends ACK', 'ACK', 'ESTABLISHED', 'SYN_RCVD'],
      ['server', 'receives ACK', '-', 'ESTABLISHED', 'ESTABLISHED'],
      ['client', 'app closes: sends FIN', 'FIN', 'FIN_WAIT_1', 'ESTABLISHED'],
      ['server', 'app closes before the FIN arrives: sends FIN', 'FIN', 'FIN_WAIT_1', 'FIN_WAIT_1'],
      ['client', 'receives the server FIN, sends ACK', 'ACK', 'CLOSING', 'FIN_WAIT_1'],
      ['server', 'receives the client FIN, sends ACK', 'ACK', 'CLOSING', 'CLOSING'],
      ['client', 'receives ACK', '-', 'TIME_WAIT', 'CLOSING'],
      ['server', 'receives ACK', '-', 'TIME_WAIT', 'TIME_WAIT'],
      ['client', 'TIME_WAIT timer expires', '-', 'CLOSED', 'TIME_WAIT'],
      ['server', 'TIME_WAIT timer expires', '-', 'CLOSED', 'CLOSED'],
    ],
    'server-first': [
      ['client', 'active open: send SYN', 'SYN', 'SYN_SENT', 'LISTEN'],
      ['server', 'receives SYN, sends SYN-ACK', 'SYN-ACK', 'SYN_SENT', 'SYN_RCVD'],
      ['client', 'receives SYN-ACK, sends ACK', 'ACK', 'ESTABLISHED', 'SYN_RCVD'],
      ['server', 'receives ACK', '-', 'ESTABLISHED', 'ESTABLISHED'],
      ['server', 'app closes first: sends FIN', 'FIN', 'ESTABLISHED', 'FIN_WAIT_1'],
      ['client', 'receives FIN, sends ACK', 'ACK', 'CLOSE_WAIT', 'FIN_WAIT_1'],
      ['server', 'receives ACK', '-', 'CLOSE_WAIT', 'FIN_WAIT_2'],
      ['client', 'app closes: sends FIN', 'FIN', 'LAST_ACK', 'FIN_WAIT_2'],
      ['server', 'receives FIN, sends ACK', 'ACK', 'LAST_ACK', 'TIME_WAIT'],
      ['client', 'receives ACK', '-', 'CLOSED', 'TIME_WAIT'],
      ['server', 'TIME_WAIT timer expires', '-', 'CLOSED', 'CLOSED'],
    ],
  };
  function hsRun(scenario) {
    const steps = HS[scenario];
    const cols = ['Step', 'Who', 'What happens', 'Segment', 'Client', 'Server'];
    const rows = [['0', '-', 'both sides start', '-', 'CLOSED', 'LISTEN']];
    const trace = [['CLOSED', 'LISTEN']];
    const frames = [{ line: 0, note: 'The client starts CLOSED and the server starts LISTEN. Each row is one segment or timer event, and the state table decides the next state.', view: 'table', cols, rows: clone(rows), hl: {} }];
    steps.forEach(([who, what, seg, cs, ss], i) => {
      rows.push([String(i + 1), who, what, seg, cs, ss]);
      trace.push([cs, ss]);
      const col = who === 'client' ? 4 : 5;
      frames.push({
        line: seg === '-' ? (/TIME_WAIT/.test(what) ? 4 : 2) : 1,
        note: `${who === 'client' ? 'Client' : 'Server'}: ${what}. ${seg === '-' ? 'No segment is sent; the state changes on receipt or on a timer.' : `The ${seg} segment carries the step, and the state moves on the event.`}`,
        view: 'table', cols, rows: rows.map((x) => x.slice()), hl: { [`${i + 1},${col}`]: 'write' },
      });
    });
    frames.push({ line: 5, note: `Done. Both sides end in CLOSED. The trace has ${trace.length} pairs of states.`, view: 'table', cols, rows: rows.map((x) => x.slice()), hl: {} });
    return { frames, result: { trace } };
  }

  /* ---------- 8. CSMA/CD binary exponential backoff ---------- */
  function csmaRun(N, L, seed) {
    let s = seed >>> 0 || 1;
    const draw = () => { s = (s ^ (s << 13)) >>> 0; s = (s ^ (s >>> 17)) >>> 0; s = (s ^ (s << 5)) >>> 0; return s / 4294967296; };
    const cols = ['Slot', 'Station', 'Event', 'Detail'];
    const rows = [], frames = [];
    const emit = (T, who, what, detail, kind, line, note) => {
      rows.push([String(T), who, what, detail]);
      frames.push({ line, note, view: 'table', cols, rows: rows.map((x) => x.slice()), hl: { [`${rows.length - 1},2`]: kind } });
    };
    frames.push({ line: 0, note: `All ${N} stations have a frame ready at slot 0 and sense an idle channel, so they all transmit at once.`, view: 'table', cols, rows: [], hl: {} });
    const st = [];
    for (let i = 1; i <= N; i++) st.push({ id: i, next: 0, attempts: 0, done: false });
    let busy = 0, collisions = 0;
    const order = [], failed = [];
    for (;;) {
      const active = st.filter((x) => !x.done);
      if (!active.length) break;
      let T = Infinity;
      active.forEach((x) => { const v = Math.max(x.next, busy); if (v < T) T = v; });
      const cont = active.filter((x) => Math.max(x.next, busy) === T);
      if (cont.length === 1) {
        const x = cont[0];
        x.done = true; order.push(x.id); busy = T + L;
        emit(T, `S${x.id}`, 'transmits', `frame holds the channel for ${L} slots`, 'done', 2, `Only S${x.id} transmits in slot ${T}, so its frame succeeds. Other stations wait until the channel is free again at slot ${busy}.`);
      } else {
        collisions++; busy = T + 1;
        emit(T, cont.map((x) => `S${x.id}`).join(' + '), 'collision', 'channel jammed for 1 slot', 'compare', 3, `Two or more stations transmitted in the same slot, so their signals collide and nobody gets through. Each collider must back off before trying again.`);
        cont.forEach((x) => {
          x.attempts++;
          if (x.attempts >= 16) {
            x.done = true; failed.push(x.id);
            emit(T, `S${x.id}`, 'gives up', '16 collisions for this frame', 'miss', 4, 'After 16 collisions the station discards the frame, so the network does not stay jammed forever.');
          } else {
            const u = draw(), K = Math.floor(u * Math.pow(2, Math.min(x.attempts, 10)));
            x.next = T + 1 + K;
            emit(T, `S${x.id}`, 'backoff', `attempt ${x.attempts}: draw ${u.toFixed(4)}, K = ${K}, retry at slot ${x.next}`, 'write', 5, `The window doubles with each collision (2^${Math.min(x.attempts, 10)} choices). The station picks K slots at random, so two colliders are unlikely to pick the same value again.`);
          }
        });
      }
    }
    frames.push({ line: 7, note: `Done. Order of success: ${order.map((i) => 'S' + i).join(', ') || 'none'}. Collisions: ${collisions}.`, view: 'table', cols, rows: rows.map((x) => x.slice()), hl: {} });
    return { frames, result: { order, collisions, failed, end: busy } };
  }

  /* ---------- 9. spanning tree (root bridge and port roles) ---------- */
  function stpRun(edges) {
    const cols = ['Step', 'Item', 'Decision'];
    if (!edges.length) {
      const f = { view: 'graph', nodes: [], edges: [], weighted: true, nodeHl: {}, edgeHl: {}, nodeLabel: {} };
      return { frames: [Object.assign({ line: -1, note: 'No links, so there is no bridge to root and no port to block.' }, f), Object.assign({ line: 6, note: 'Done: nothing to report.' }, f)], result: { root: null, rootPorts: {}, blocked: [] } };
    }
    const seen = {};
    edges.forEach(([u, v]) => {
      if (u === v) throw new Error('a link needs two different bridges');
      const k = pairKey(u, v);
      if (seen[k]) throw new Error('each pair of bridges can have only one link');
      seen[k] = true;
    });
    const W = weightsOf(edges);
    const nodes = H.nodesOf(edges);
    const nb = neighboursOf(nodes, W);
    const root = nodes[0];
    const cost = {};
    nodes.forEach((x) => { cost[x] = null; });
    cost[root] = 0;
    for (let k = 0; k < nodes.length; k++) {
      Object.keys(W).forEach((key) => {
        const [u, v] = splitKey(key), w = W[key];
        if (cost[u] != null && (cost[v] == null || cost[u] + w < cost[v])) cost[v] = cost[u] + w;
        if (cost[v] != null && (cost[u] == null || cost[v] + w < cost[u])) cost[u] = cost[v] + w;
      });
    }
    if (nodes.some((x) => cost[x] == null)) throw new Error('the links must connect every bridge');
    const rootPort = {};
    nodes.forEach((b) => {
      if (b === root) return;
      rootPort[b] = nb[b].find((p) => cost[p] + W[pairKey(p, b)] === cost[b]);
    });
    const E = linkList(W);
    const blockedLinks = E.filter(([u, v]) => rootPort[u] !== v && rootPort[v] !== u);
    const frames = [];
    const cl = {};
    nodes.forEach((x) => { cl[x] = `c=${cost[x]}`; });
    const treeEdges = () => {
      const eh = {};
      nodes.forEach((b) => { if (b !== root) eh[H.ek(b, rootPort[b], false)] = 'path'; });
      return eh;
    };
    const state = (line, note, nodeHl, eh, extra) => gstate(nodes, E, line, note, Object.assign({ nodeHl, edgeHl: eh || {}, nodeLabel: Object.assign({}, cl) }, extra || {}));
    frames.push(state(0, `The root bridge is the one with the lowest ID. Here IDs are the names, so ${root} is the root. Its cost to itself is 0.`, { [root]: 'final' }, {}));
    nodes.forEach((b, i) => {
      frames.push(state(1, b === root ? `${root} is the root, so its cost is 0.` : `${b}'s cost is its least path cost to ${root}: ${cost[b]}. The label shows it.`, Object.assign({ [root]: 'final' }, Object.fromEntries(nodes.slice(0, i + 1).map((x) => [x, x === root ? 'final' : 'frontier'])), {}), {}));
    });
    const chosen = {};
    nodes.forEach((b) => {
      if (b === root) return;
      chosen[b] = true;
      const p = rootPort[b];
      const hl = { [root]: 'final' };
      Object.keys(chosen).forEach((x) => { hl[x] = 'done'; });
      frames.push(state(2, `${b} picks its root port: the link to ${p}, which gives the lowest cost to the root (${cost[p]} + ${W[pairKey(p, b)]} = ${cost[b]}). That link forwards.`, hl, treeEdges()));
    });
    const hl2 = {};
    nodes.forEach((x) => { hl2[x] = x === root ? 'final' : 'done'; });
    blockedLinks.forEach(([u, v], i) => {
      const win = cost[u] < cost[v] || (cost[u] === cost[v] && u < v) ? u : v;
      const loseEnd = win === u ? v : u;
      const eh = Object.assign(treeEdges(), {});
      blockedLinks.slice(0, i + 1).forEach(([a, b]) => { eh[H.ek(a, b, false)] = 'removed'; });
      frames.push(state(4, `Link ${u}-${v} is not a root link. The end with the lower (cost, ID) pair, ${win}, is the designated port and forwards. The ${loseEnd} end is blocked.`, hl2, eh));
    });
    const blocked = blockedLinks.map(([u, v]) => [u, v]);
    const eh = treeEdges();
    blockedLinks.forEach(([u, v]) => { eh[H.ek(u, v, false)] = 'removed'; });
    frames.push(state(6, `Done. Root ${root}. Blocked links: ${blocked.map((x) => x.join('-')).join(', ') || 'none'}. The forwarding links form a tree with no loops.`, hl2, eh));
    const rootPorts = {};
    nodes.forEach((b) => { if (b !== root) rootPorts[b] = rootPort[b]; });
    return { frames, result: { root, rootPorts, blocked } };
  }

  /* ---------- 10. switch MAC learning ---------- */
  function macRun(hostsText, trafficText) {
    const hostPort = {}, ports = new Set();
    items(hostsText).forEach((it) => {
      const m = /^([A-Za-z0-9_]+)\s*:\s*(\d+)$/.exec(it);
      if (!m || Number(m[2]) < 1) throw new Error('write each host as "A:1" (name, colon, port number from 1)');
      hostPort[m[1]] = Number(m[2]); ports.add(Number(m[2]));
    });
    const flood = [...ports].sort((a, b) => a - b);
    const cols = ['#', 'Frame', 'Learn', 'Look up destination', 'Send out ports'];
    const table = {}, rows = [], outs = [], frames = [];
    frames.push({ line: -1, note: `The switch has ports ${flood.join(', ') || 'none'}. It starts with an empty MAC table, so it knows nobody yet.`, view: 'table', cols, rows: [], hl: {} });
    items(trafficText).forEach((it, i) => {
      const m = /^([A-Za-z0-9_]+)\s*>\s*([A-Za-z0-9_]+)$/.exec(it);
      if (!m) throw new Error('write each frame as "A>B" (sender, greater-than, receiver)');
      const S = m[1], D = m[2];
      if (hostPort[S] == null || hostPort[D] == null) throw new Error(`"${it}" names a host that is not in the hosts list`);
      const p = hostPort[S];
      table[S] = p;
      let out, look;
      if (table[D] != null) {
        if (table[D] === p) { out = []; look = `${D} is on port ${table[D]}, the same port: filter (drop)`; }
        else { out = [table[D]]; look = `${D} is on port ${table[D]}: forward only there`; }
      } else {
        out = flood.filter((x) => x !== p);
        look = `${D} is unknown: flood to every other port`;
      }
      outs.push(out);
      rows.push([String(i + 1), `${S} to ${D}`, `${S} = port ${p}`, look, out.length ? out.join(', ') : 'none']);
      const kind = table[D] == null ? 'miss' : out.length ? 'done' : 'compare';
      frames.push({
        line: table[D] == null ? 3 : 2,
        note: `Frame ${i + 1} from ${S} arrives on port ${p}. The switch learns that ${S} is behind port ${p}. ${table[D] == null ? `It does not know ${D}, so it floods, which is safe but wasteful.` : `It knows ${D}, so it forwards only where ${D} is.`}`,
        view: 'table', cols, rows: rows.map((x) => x.slice()), hl: { [`${rows.length - 1},4`]: kind },
      });
    });
    frames.push({ line: 5, note: 'Done. The table holds what the switch learned. Each entry was learned from the source of a frame it saw.', view: 'table', cols, rows: rows.map((x) => x.slice()), hl: {} });
    const sorted = {};
    Object.keys(table).sort().forEach((k) => { sorted[k] = table[k]; });
    return { frames, result: { out: outs, table: sorted } };
  }

  /* ---------- 11. ARP cache ---------- */
  function arpRun(lookupText, ttl, silentText) {
    const silent = new Set(items(silentText));
    const cache = {};
    const cols = ['Time', 'Host', 'Cache before', 'Outcome', 'Cache after'];
    const rows = [], frames = [], outcomes = [];
    let last = -1, broadcasts = 0;
    frames.push({ line: 0, note: `The cache starts empty. Each entry lasts ${ttl} ticks from the moment it is stored.`, view: 'table', cols, rows: [], hl: {} });
    items(lookupText).forEach((it) => {
      const m = /^(\d+)\s+([A-Za-z0-9_]+)$/.exec(it);
      if (!m) throw new Error('write each lookup as "time host" (for example "0 B")');
      const t = Number(m[1]), h = m[2];
      if (t < last) throw new Error('times must not go backwards');
      last = t;
      const before = cache[h] != null ? `${h} until ${cache[h]}` : 'empty';
      let outcome, line, note;
      if (cache[h] != null && t < cache[h]) {
        outcome = 'hit'; line = 1;
        note = `${h} is cached and still valid (${t} is before ${cache[h]}), so the host answers from memory and sends no broadcast.`;
      } else {
        delete cache[h];
        broadcasts++;
        line = 2;
        if (silent.has(h)) {
          outcome = 'no-reply'; line = 4;
          note = `No entry is valid, so the host broadcasts an ARP request for ${h}. ${h} stays silent, so nothing is cached and the lookup fails.`;
        } else {
          cache[h] = t + ttl; outcome = 'request'; line = 3;
          note = `No entry is valid, so the host broadcasts an ARP request. ${h} replies, and the answer is stored until ${cache[h]}.`;
        }
      }
      outcomes.push(outcome);
      const after = cache[h] != null ? `${h} until ${cache[h]}` : 'empty';
      rows.push([String(t), h, before, outcome, after]);
      frames.push({ line, note, view: 'table', cols, rows: rows.map((x) => x.slice()), hl: { [`${rows.length - 1},3`]: outcome === 'hit' ? 'done' : outcome === 'no-reply' ? 'miss' : 'active' } });
    });
    frames.push({ line: 5, note: `Done. ${broadcasts} broadcast${broadcasts === 1 ? '' : 's'} were needed. Every other lookup was served from the cache.`, view: 'table', cols, rows: rows.map((x) => x.slice()), hl: {} });
    return { frames, result: { outcomes, broadcasts } };
  }

  /* ---------- 12. NAT with port translation ---------- */
  function natRun(text) {
    const PUB = '203.0.113.1';
    let nextPort = 40000;
    const map = {}, rev = {};
    const cols = ['#', 'Direction', 'Packet', 'Result', 'Mappings so far'];
    const rows = [], frames = [], out = [];
    frames.push({ line: 0, note: `The router owns public address ${PUB}. The first free public port is ${nextPort}. It hands out ports in order, counting up from 40000. This lab uses that simple rule; real routers vary the ports they pick.`, view: 'table', cols, rows: [], hl: {} });
    items(text).forEach((it, i) => {
      const p = it.split(/\s+/);
      if (p.length !== 3 || (p[0] !== 'out' && p[0] !== 'in') || !p[1].includes(':') || !p[2].includes(':')) {
        throw new Error('write each packet as "out <private ip:port> <remote ip:port>" or "in <remote ip:port> <public ip:port>"');
      }
      let res, line, note, kind;
      if (p[0] === 'out') {
        const S = p[1], D = p[2];
        line = 2;
        if (map[S] == null) { map[S] = nextPort; rev[nextPort] = S; nextPort++; }
        res = `${PUB}:${map[S]} -> ${D}`; kind = 'done';
        note = `The inside host ${S} sends out. Its source is rewritten to ${PUB}:${map[S]}, so replies to that port can find it again.`;
      } else {
        const R = p[1], dst = p[2], idx = dst.lastIndexOf(':');
        const ip = dst.slice(0, idx), port = Number(dst.slice(idx + 1));
        if (ip === PUB && rev[port] != null) {
          line = 4; res = `${R} -> ${rev[port]}`; kind = 'done';
          note = `The reply is for public port ${port}, which the table maps to ${rev[port]}. The destination is rewritten back to that private address.`;
        } else {
          line = 5; res = 'drop'; kind = 'miss';
          note = `Nothing maps public port ${port} at ${ip}, so the router has no inside host to deliver to and drops the packet.`;
        }
      }
      out.push(res);
      rows.push([String(i + 1), p[0], it, res, Object.keys(map).map((k) => `${k}=${map[k]}`).join(', ') || 'none']);
      frames.push({ line, note, view: 'table', cols, rows: rows.map((x) => x.slice()), hl: { [`${rows.length - 1},3`]: kind } });
    });
    frames.push({ line: -1, note: `Done. ${Object.keys(map).length} inside address and port pair${Object.keys(map).length === 1 ? '' : 's'} have mappings.`, view: 'table', cols, rows: rows.map((x) => x.slice()), hl: {} });
    const mappings = {};
    Object.keys(map).sort().forEach((k) => { mappings[k] = map[k]; });
    return { frames, result: { out, mappings } };
  }

  /* ---------- 13. iterative DNS resolution (fixed toy hierarchy) ---------- */
  const DNS_DB = {
    root: { deleg: { com: 'tld-com', org: 'tld-org' } },
    'tld-com': { deleg: { 'example.com': 'ns1.example.com' } },
    'tld-org': { deleg: { 'example.org': 'ns1.example.org' } },
    'ns1.example.com': { zone: 'example.com', recs: { 'www.example.com': '192.0.2.10', 'mail.example.com': '192.0.2.25' } },
    'ns1.example.org': { zone: 'example.org', recs: { 'www.example.org': '192.0.2.80' } },
  };
  const DNS_TREE = [
    { id: 'resolver', label: 'resolver', children: ['root'] },
    { id: 'root', label: 'root (.)', children: ['tld-com', 'tld-org'] },
    { id: 'tld-com', label: 'tld-com (com)', children: ['ns1.example.com'] },
    { id: 'tld-org', label: 'tld-org (org)', children: ['ns1.example.org'] },
    { id: 'ns1.example.com', label: 'ns1.example.com', children: [] },
    { id: 'ns1.example.org', label: 'ns1.example.org', children: [] },
  ];
  function dnsRun(text) {
    const name = String(text == null ? '' : text).trim().toLowerCase().replace(/\.$/, '');
    if (!name) throw new Error('type a name, for example www.example.com');
    const asked = [], frames = [], notes = {};
    const treeFrame = (line, note, hl) => ({ line, note, view: 'tree', root: 'resolver', nodes: DNS_TREE.map((n) => Object.assign({}, n, { children: n.children.slice(), note: notes[n.id] })), hl });
    frames.push(treeFrame(0, `The resolver is asked for ${name}. It does the asking itself, one server at a time, starting at the root.`, {}));
    let server = 'root', status = null, address = null;
    for (let guard = 0; guard < 10 && status == null; guard++) {
      asked.push(server);
      const d = DNS_DB[server];
      const before = {};
      asked.slice(0, -1).forEach((s) => { before[s] = 'visited'; });
      frames.push(treeFrame(4, `The resolver sends its query for ${name} to ${server}.`, Object.assign({}, before, { [server]: 'active' })));
      if (d.zone) {
        if (d.recs[name] != null) {
          status = 'NOERROR'; address = d.recs[name]; notes[server] = `answer ${address}`;
          frames.push(treeFrame(1, `${server} is authoritative for ${d.zone} and holds ${name}: ${address}. This is the final answer.`, Object.assign({}, before, { [server]: 'found' })));
        } else {
          status = 'NXDOMAIN'; notes[server] = 'no such name';
          frames.push(treeFrame(3, `${server} is authoritative for ${d.zone}, and it has no record for ${name}. The answer is NXDOMAIN (no such name).`, Object.assign({}, before, { [server]: 'miss' })));
        }
        break;
      }
      const keys = Object.keys(d.deleg).filter((k) => name === k || name.endsWith(`.${k}`)).sort((a, b) => b.length - a.length);
      if (!keys.length) {
        status = 'NXDOMAIN'; notes[server] = 'no delegation';
        frames.push(treeFrame(3, `${server} knows no server for ${name}, so it answers NXDOMAIN without a referral.`, Object.assign({}, before, { [server]: 'miss' })));
        break;
      }
      const next = d.deleg[keys[0]];
      notes[server] = `refers to ${next}`;
      frames.push(treeFrame(2, `${server} does not hold the record, but it knows the server for ${keys[0]}. It replies with a referral to ${next}.`, Object.assign({}, before, { [server]: 'visited' })));
      frames.push(treeFrame(4, `The resolver takes the referral and will ask ${next} next. This lab has no cache, so every lookup starts at the root.`, Object.assign({}, before, { [server]: 'visited' })));
      server = next;
    }
    frames.push(treeFrame(5, `Done. Status ${status}. Servers asked, in order: ${asked.join(' then ')}.`, Object.fromEntries(asked.map((s, i) => [s, i === asked.length - 1 ? (status === 'NOERROR' ? 'found' : 'miss') : 'visited']))));
    return { frames, result: { status, address, asked: asked.slice() } };
  }

  /* ---------- 14. token bucket ---------- */
  function arrivals(text) {
    const out = [];
    let last = -1;
    items(text).forEach((it) => {
      const m = /^(\d+)\s*:\s*(\d+)$/.exec(it);
      if (!m) throw new Error('write each arrival as "time:size", for example "0:3, 2:4"');
      const t = Number(m[1]), size = Number(m[2]);
      if (size < 1) throw new Error('each size must be at least 1');
      if (t < last) throw new Error('arrival times must not go backwards');
      last = t;
      out.push({ t, size });
    });
    return out;
  }
  function tokenRun(burst, rate, text) {
    const arr = arrivals(text);
    const cols = ['#', 'Time', 'Size', 'Tokens after refill', 'Decision', 'Tokens after'];
    const rows = [], frames = [], acc = [], drop = [];
    let tokens = burst, last = 0;
    frames.push({ line: 0, note: `The bucket starts full with ${burst} tokens. Tokens drip in at ${rate} per tick, up to the ${burst}-token limit. A packet is sent only if enough tokens are waiting.`, view: 'table', cols, rows: [], hl: {} });
    arr.forEach((a, i) => {
      tokens = Math.min(burst, tokens + rate * (a.t - last));
      last = a.t;
      const refill = tokens;
      let decision, kind, line, note;
      if (a.size <= tokens) {
        tokens -= a.size; acc.push(i); decision = 'accept'; kind = 'done'; line = 3;
        note = `${refill} token${refill === 1 ? ' is' : 's are'} available and the packet needs ${a.size}, so packet ${i} conforms. It spends ${a.size}, leaving ${tokens}.`;
      } else {
        drop.push(i); decision = 'drop'; kind = 'miss'; line = 4;
        note = `Only ${refill} token${refill === 1 ? ' is' : 's are'} available, which is less than the ${a.size} the packet needs. The packet breaks the rate limit, so it is dropped. Nothing is saved up for it.`;
      }
      rows.push([String(i), String(a.t), String(a.size), String(refill), decision, String(tokens)]);
      frames.push({ line, note, view: 'table', cols, rows: rows.map((x) => x.slice()), hl: { [`${rows.length - 1},4`]: kind } });
    });
    frames.push({ line: 5, note: `Done. ${acc.length} packet${acc.length === 1 ? '' : 's'} accepted, ${drop.length} dropped, ${tokens} tokens left.`, view: 'table', cols, rows: rows.map((x) => x.slice()), hl: {} });
    return { frames, result: { accepted: acc, dropped: drop, tokens } };
  }

  /* ---------- 15. leaky bucket (queue and fixed output rate) ---------- */
  function leakyRun(cap, text) {
    const arr = arrivals(text);
    const cols = ['#', 'Arrives', 'Size', 'Backlog before', 'Decision', 'Leaves (start to finish)'];
    const rows = [], frames = [], sent = [], drop = [];
    let busy = 0;
    frames.push({ line: 0, note: `The output link sends one unit per tick. The bucket holds at most ${cap} units of unsent work, and the bucket is empty at the start.`, view: 'table', cols, rows: [], hl: {} });
    arr.forEach((a, i) => {
      const backlog = Math.max(0, busy - a.t);
      if (backlog + a.size > cap) {
        drop.push(i);
        rows.push([String(i), String(a.t), String(a.size), String(backlog), 'drop', '-']);
        frames.push({ line: 3, note: `Packet ${i} needs ${a.size} units, but ${backlog} are already waiting and the bucket holds ${cap}. It overflows, so it is dropped.`, view: 'table', cols, rows: rows.map((x) => x.slice()), hl: { [`${rows.length - 1},4`]: 'miss' } });
      } else {
        const start = Math.max(a.t, busy), fin = start + a.size;
        busy = fin;
        sent.push([i, start, fin]);
        rows.push([String(i), String(a.t), String(a.size), String(backlog), 'queue', `${start} to ${fin}`]);
        frames.push({ line: 4, note: `Packet ${i} fits. It waits until tick ${start}, then leaves at one unit per tick, finishing at ${fin}. The output is smooth even when the input came in bursts.`, view: 'table', cols, rows: rows.map((x) => x.slice()), hl: { [`${rows.length - 1},5`]: 'done' } });
      }
    });
    frames.push({ line: 5, note: `Done. ${sent.length} packet${sent.length === 1 ? '' : 's'} sent, ${drop.length} dropped.`, view: 'table', cols, rows: rows.map((x) => x.slice()), hl: {} });
    return { frames, result: { sent, dropped: drop } };
  }

  /* ---------- registry entries ---------- */
  const dvDefault = 'A-B 4, A-C 2, B-C 1, C-D 6, B-D 5, D-E 3';

  A.add({
    id: 'distance-vector', name: 'Distance-vector routing (rounds of updates)', domain: 'net', skill: 'net.routing', view: 'table', family: 'Routing',
    summary: 'Each router keeps a table of the cost to every destination and the neighbour it goes through. In each round every router looks at its neighbours\' tables from the last round and picks the cheapest way to each destination. Costs spread outward one link per round, like a wave, until no table changes. Use it to see how routers agree without anyone knowing the whole map. This lab runs in synchronous rounds, where every router updates at once, and it does not model a failed link.',
    complexity: [['Time per round', 'O(V × E) work across all routers'], ['Rounds to converge', 'at most V - 1 rounds with changes (a shortest path has at most V - 1 links)'], ['Space per router', 'O(V) table entries'], ['Weakness', 'slow to react to bad news (count to infinity; this lab does not show that case)']],
    code: ['T[x][x] = 0; T[x][v] = link cost for each neighbour v; others unknown', 'repeat, one round at a time (all routers use last round\'s tables):', '  for each router x, and each destination d not x:', '    cost = min over neighbours v of (link cost x-v + T[v][d]); keep the neighbour v that gives it', '    T[x][d] = that cost and next hop', 'stop when a whole round changes nothing'],
    inputs: [{ key: 'edges', label: 'Links (A-B 4 means cost 4)', type: 'edges', default: dvDefault, max: 12 }],
    presets: [{ label: 'A path A-B-C', values: { edges: 'A-B 1, B-C 1' } }, { label: 'A long direct link', values: { edges: 'A-B 1, B-C 1, A-C 5' } }],
    run({ edges }) { return dvRun(edges); },
    gen(r) {
      const n = ri(r, 3, 5), names = NAMES.slice(0, n), e = [];
      const k = ri(r, 2, 6);
      for (let i = 0; i < k; i++) { const a = Math.floor(r() * n), b = Math.floor(r() * n); if (a !== b) e.push([names[a], names[b], ri(r, 1, 9)]); }
      if (!e.length) e.push(['A', 'B', 3]);
      return { edges: e };
    },
    tests: [
      { input: { edges: [['A', 'B', 1], ['B', 'C', 1]] }, expect: { rounds: 1, tables: { A: { B: [1, 'B'], C: [2, 'B'] }, B: { A: [1, 'A'], C: [1, 'C'] }, C: { A: [2, 'B'], B: [1, 'B'] } } } },
      { input: { edges: [['A', 'B', 3]] }, expect: { rounds: 0, tables: { A: { B: [3, 'B'] }, B: { A: [3, 'A'] } } } },
      { input: { edges: [['A', 'B', 1], ['B', 'C', 1], ['A', 'C', 5]] }, expect: { rounds: 1, tables: { A: { B: [1, 'B'], C: [2, 'B'] }, B: { A: [1, 'A'], C: [1, 'C'] }, C: { A: [2, 'B'], B: [1, 'B'] } } } },
      { input: { edges: [] }, expect: { rounds: 0, tables: {} } },
    ],
  });

  A.add({
    id: 'link-state', name: 'Link-state routing (SPF table)', domain: 'net', skill: 'net.routing', view: 'graph', family: 'Routing',
    summary: 'Every router knows the whole map, so each one can compute its own best routes alone. Costs must not be negative, which this method needs. It runs Dijkstra\'s shortest-path-first algorithm from itself: always settle the closest unsettled router, then offer its neighbours a better distance through it. The result is a table of cost and first hop for each router. Use it to see why link-state routers agree on paths without passing tables around.',
    complexity: [['Time (simple version)', 'O(V²)'], ['Time (heap version)', 'O((V + E) log V)'], ['Space', 'O(V + E) for the map'], ['Reacts to change', 'every router recomputes after a link cost changes']],
    code: ['dist[root] = 0; every other router is unknown (infinity)', 'while some router is unsettled and reachable:', '  u = the unsettled router with the least dist (ties: alphabetical)', '  settle u; its tree link is the one that set its distance', '  for each neighbour v of u (alphabetical), not yet settled:', '    if dist[u] + cost(u,v) < dist[v]: set dist[v], parent and first hop', 'done: table = (cost, first hop) for each reachable router'],
    inputs: [{ key: 'edges', label: 'Links (A-B 2 means cost 2)', type: 'edges', default: 'A-B 2, A-C 5, B-C 1, C-D 1, B-D 4', max: 12 }, { key: 'root', label: 'Router building its table', type: 'text', default: 'A', max: 8 }],
    presets: [{ label: 'Tie between two paths', values: { edges: 'A-B 1, A-C 1, B-D 1, C-D 1', root: 'A' } }, { label: 'Two separate parts', values: { edges: 'A-B 1, C-D 1', root: 'A' } }],
    run({ edges, root }) { return lsRun(edges, root); },
    gen(r) {
      const n = ri(r, 3, 5), names = NAMES.slice(0, n), e = [];
      const k = ri(r, 3, 7);
      for (let i = 0; i < k; i++) { const a = Math.floor(r() * n), b = Math.floor(r() * n); if (a !== b) e.push([names[a], names[b], ri(r, 1, 9)]); }
      if (!e.length) e.push(['A', 'B', 2]);
      return { edges: e, root: e[0][0] };
    },
    tests: [
      { input: { edges: [['A', 'B', 1], ['B', 'C', 1], ['A', 'C', 5]], root: 'A' }, expect: { B: [1, 'B'], C: [2, 'B'] } },
      { input: { edges: [['A', 'B', 2], ['A', 'C', 5], ['B', 'C', 1], ['C', 'D', 1]], root: 'A' }, expect: { B: [2, 'B'], C: [3, 'B'], D: [4, 'B'] } },
      { input: { edges: [['A', 'B', 1], ['A', 'C', 1], ['B', 'D', 1], ['C', 'D', 1]], root: 'A' }, expect: { B: [1, 'B'], C: [1, 'C'], D: [2, 'B'] } },
      { input: { edges: [['A', 'B', 1], ['C', 'D', 1]], root: 'A' }, expect: { B: [1, 'B'] } },
      { input: { edges: [['A', 'B', 1]], root: 'Z' }, expect: {} },
    ],
  });

  A.add({
    id: 'stop-and-wait', name: 'Stop-and-wait ARQ', domain: 'net', skill: 'net.transport', view: 'table', family: 'Reliable transfer',
    summary: 'The sender sends one frame and then waits. The receiver answers each good frame with an ACK. If the ACK does not arrive before the timer runs out, the sender resends the same frame. Alternating sequence bits let the receiver tell a new frame from a duplicate. It is simple and correct, but it wastes much of the link when the round trip is long, because only one frame goes out per round trip.',
    complexity: [['Link use', 'one frame per round trip, so at most transmit time / round trip'], ['Sequence numbers', '0 and 1 (alternating bit)'], ['Timers', 'one timer, for the one frame in flight']],
    code: ['n = 0 (the receiver expects frame 0)', 'send frame n (bit n mod 2) and start the timer', 'wait: if ACK n+1 arrives, stop the timer and move to frame n+1', 'if the timer expires first, resend frame n and restart the timer', 'receiver: deliver a frame it expects, always send an ACK', 'done: when the ACK for the last frame arrives'],
    inputs: arqInputs(false).filter((x) => x.key !== 'window'),
    presets: [{ label: 'Lost frame', values: { frames: '3', timeout: '4', loseData: '1', loseAck: '' } }, { label: 'Lost ACK', values: { frames: '2', timeout: '3', loseData: '', loseAck: '0' } }],
    run(input) { return snwRun(input); },
    gen: arqGen(false),
    tests: [
      { input: { frames: 3, timeout: 4, loseData: [], loseAck: [] }, expect: { finish: 6, transmissions: 3, retransmissions: 0 } },
      { input: { frames: 3, timeout: 4, loseData: [1], loseAck: [] }, expect: { finish: 10, transmissions: 4, retransmissions: 1 } },
      { input: { frames: 1, timeout: 3, loseData: [], loseAck: [0] }, expect: { finish: 5, transmissions: 2, retransmissions: 1 } },
      { input: { frames: 0, timeout: 4, loseData: [], loseAck: [] }, expect: { finish: 0, transmissions: 0, retransmissions: 0 } },
    ],
  });

  A.add({
    id: 'go-back-n', name: 'Go-Back-N ARQ', domain: 'net', skill: 'net.transport', view: 'table', family: 'Reliable transfer',
    summary: 'The sender may have up to W frames unACKed at once, which keeps the link busy. ACKs are cumulative: ACK k says every frame below k arrived. The receiver keeps no buffer, so an out-of-order frame is discarded. When the timer for the oldest frame runs out, the sender goes back and resends everything from that frame on. Use it to see why one loss can cost a whole window.',
    complexity: [['Window', 'up to W unACKed frames (W < 2^m for m-bit sequence numbers)'], ['Receiver buffer', 'none: out-of-order frames are discarded'], ['Retransmissions after one loss', 'every frame from the lost one onward']],
    code: ['base = 0, next = 0, expected = 0 (receiver); timer off', 'each tick: handle ACKs that arrive now', '  if ACK k > base: base = k; restart the timer, or stop it if base == next', 'handle frames that arrive now, in the order sent', '  if n == expected: deliver, expected++; send ACK expected', '  else: discard (duplicate or out of order); send ACK expected', 'if the timer expires: next = base (go back N); restart the timer', 'while next < base + W and next < N: send frame next; next++', 'done: when base == N'],
    inputs: arqInputs(true),
    presets: [{ label: 'Lost frame, window 3', values: { frames: '5', window: '3', timeout: '4', loseData: '1', loseAck: '' } }, { label: 'Lost ACK, window 2', values: { frames: '3', window: '2', timeout: '4', loseData: '', loseAck: '1' } }],
    run(input) { return gbnRun(input); },
    gen: arqGen(true),
    tests: [
      { input: { frames: 3, window: 2, timeout: 4, loseData: [], loseAck: [] }, expect: { finish: 4, transmissions: 3, retransmissions: 0 } },
      { input: { frames: 3, window: 2, timeout: 4, loseData: [1], loseAck: [] }, expect: { finish: 8, transmissions: 5, retransmissions: 2 } },
      { input: { frames: 1, window: 1, timeout: 3, loseData: [], loseAck: [0] }, expect: { finish: 5, transmissions: 2, retransmissions: 1 } },
      { input: { frames: 0, window: 3, timeout: 4, loseData: [], loseAck: [] }, expect: { finish: 0, transmissions: 0, retransmissions: 0 } },
    ],
  });

  A.add({
    id: 'selective-repeat', name: 'Selective Repeat ARQ', domain: 'net', skill: 'net.transport', view: 'table', family: 'Reliable transfer',
    summary: 'Like Go-Back-N, the sender may have W frames in flight, but each frame has its own ACK and its own timer. The receiver buffers out-of-order frames inside its window and delivers them in order once the gap is filled. A lost frame is resent alone, so one loss no longer costs a whole window. The price is buffer space and more timers.',
    complexity: [['Window', 'up to W frames at sender and receiver (W ≤ half the sequence space)'], ['Receiver buffer', 'up to W frames'], ['Retransmissions after one loss', 'only the lost frame']],
    code: ['sender: base = 0, next = 0; each frame has its own timer', 'each tick: handle ACKs that arrive now', '  if ACK k is for an unACKed frame in the window: mark it, stop its timer', '  slide the base past every ACKed frame', 'handle frames that arrive now, in the order sent', '  if in the receive window: buffer it, ACK it, deliver any in-order run', '  if already delivered (just below the window): ACK again, do not deliver', 'timeouts: resend each unACKed frame whose own timer expired', 'send new frames while next < base + W and next < N', 'done: when base == N'],
    inputs: arqInputs(true),
    presets: [{ label: 'Lost frame, window 2', values: { frames: '3', window: '2', timeout: '4', loseData: '1', loseAck: '' } }, { label: 'Window 4, no loss', values: { frames: '6', window: '4', timeout: '4', loseData: '', loseAck: '' } }],
    run(input) { return srRun(input); },
    gen: arqGen(true),
    tests: [
      { input: { frames: 3, window: 2, timeout: 4, loseData: [], loseAck: [] }, expect: { finish: 4, transmissions: 3, retransmissions: 0 } },
      { input: { frames: 3, window: 2, timeout: 4, loseData: [1], loseAck: [] }, expect: { finish: 6, transmissions: 4, retransmissions: 1 } },
      { input: { frames: 1, window: 1, timeout: 3, loseData: [], loseAck: [0] }, expect: { finish: 5, transmissions: 2, retransmissions: 1 } },
      { input: { frames: 0, window: 2, timeout: 4, loseData: [], loseAck: [] }, expect: { finish: 0, transmissions: 0, retransmissions: 0 } },
    ],
  });

  A.add({
    id: 'tcp-congestion', name: 'TCP congestion control (slow start, AIMD, fast recovery)', domain: 'net', skill: 'net.transport', view: 'table', family: 'Congestion control',
    summary: 'TCP grows its congestion window while the network seems to have room, and cuts it when a loss signals congestion. Slow start doubles the window each round trip until ssthresh. After that, congestion avoidance adds one segment per round trip (additive increase). Three duplicate ACKs trigger a halving and fast recovery; a timeout is more severe and restarts from one segment. This lab simplifies RFC 5681 in three ways: slow start never passes ssthresh, a second loss signal during recovery ends recovery early instead of inflating the window, and fast recovery lasts exactly one round.',
    complexity: [['Time per round trip', 'each row of the result is one round trip (RTT)'], ['Growth', 'doubling in slow start, +1 per RTT in congestion avoidance'], ['Loss response', 'halve on 3 duplicate ACKs; reset to 1 on timeout']],
    code: ['cwnd = 1 segment; ssthresh = input; no recovery', 'each round (one RTT): send cwnd segments', '  if the round has a timeout: ssthresh = max(cwnd/2, 2); cwnd = 1; slow start', '  if the round has 3 duplicate ACKs (and not recovering): ssthresh = max(cwnd/2, 2); cwnd = ssthresh + 3', '  else if recovering: cwnd = ssthresh (recovery ends)', '  else if cwnd < ssthresh: cwnd = min(2 x cwnd, ssthresh) (slow start)', '  else cwnd = cwnd + 1 (congestion avoidance)', 'done after the last round'],
    inputs: [
      { key: 'rounds', label: 'Round trips to simulate', type: 'int', default: '10', lo: 1, hi: 30 },
      { key: 'ssthresh', label: 'Starting ssthresh (segments)', type: 'int', default: '8', lo: 2, hi: 32 },
      { key: 'events', label: 'Losses, for example "5 dup, 9 timeout"', type: 'text', default: '5 dup', max: 60 },
    ],
    presets: [{ label: 'Timeout at round 3', values: { rounds: '6', ssthresh: '8', events: '3 timeout' } }, { label: 'No losses', values: { rounds: '6', ssthresh: '4', events: '' } }],
    run({ rounds, ssthresh, events }) { return tcpRun(rounds, ssthresh, events); },
    gen(r) {
      const R = ri(r, 4, 12), k = ri(r, 0, 2), parts = [];
      for (let i = 0; i < k; i++) parts.push(`${ri(r, 1, R)} ${r() < 0.5 ? 'dup' : 'timeout'}`);
      return { rounds: R, ssthresh: ri(r, 2, 10), events: parts.join(', ') };
    },
    tests: [
      { input: { rounds: 10, ssthresh: 8, events: '5 dup' }, expect: { windows: [1, 2, 4, 8, 9, 7, 4, 5, 6, 7], ssthresh: [8, 8, 8, 8, 8, 4, 4, 4, 4, 4] } },
      { input: { rounds: 5, ssthresh: 8, events: '3 timeout' }, expect: { windows: [1, 2, 4, 1, 2], ssthresh: [8, 8, 8, 2, 2] } },
      { input: { rounds: 4, ssthresh: 3, events: '' }, expect: { windows: [1, 2, 3, 4], ssthresh: [3, 3, 3, 3] } },
      { input: { rounds: 4, ssthresh: 8, events: '1 dup, 2 dup' }, expect: { windows: [1, 5, 2, 3], ssthresh: [8, 2, 2, 2] } },
      { input: { rounds: 1, ssthresh: 4, events: '' }, expect: { windows: [1], ssthresh: [4] } },
    ],
  });

  A.add({
    id: 'tcp-handshake', name: 'TCP connection: handshake and teardown states', domain: 'net', skill: 'net.transport', view: 'table', family: 'Connections',
    summary: 'A TCP connection starts with a three-way handshake: SYN, SYN-ACK, ACK. Closing takes FIN and ACK exchanges in each direction. Each side moves through named states, such as ESTABLISHED, FIN_WAIT_2 and TIME_WAIT. The state changes depend on what the side just sent or received, so a state table is the clearest way to show them.',
    complexity: [['Segments to open', '3 (three-way handshake)'], ['Segments to close', '4 in the normal case, 4 with a simultaneous close'], ['Why TIME_WAIT', 'keeps late packets of the old connection from confusing a new one, and lets a lost last ACK be sent again']],
    code: ['start: client CLOSED, server LISTEN', 'a step sends or receives one segment (or a timer fires)', '  the table gives the new state of the side that acted', '  record the pair of states after each step', 'TIME_WAIT lasts 2 x maximum segment lifetime, then CLOSED', 'done: both sides end CLOSED'],
    inputs: [{ key: 'scenario', label: 'Scenario', type: 'choice', default: 'normal', options: [['normal', 'Open, then the client closes first'], ['simultaneous', 'Open, then both sides close at once'], ['server-first', 'Open, then the server closes first']] }],
    presets: [{ label: 'Simultaneous close', values: { scenario: 'simultaneous' } }, { label: 'Server closes first', values: { scenario: 'server-first' } }],
    run({ scenario }) { return hsRun(scenario); },
    gen(r) { return { scenario: pick(r, ['normal', 'simultaneous', 'server-first']) }; },
    tests: [
      { input: { scenario: 'normal' }, expect: { trace: [['CLOSED', 'LISTEN'], ['SYN_SENT', 'LISTEN'], ['SYN_SENT', 'SYN_RCVD'], ['ESTABLISHED', 'SYN_RCVD'], ['ESTABLISHED', 'ESTABLISHED'], ['FIN_WAIT_1', 'ESTABLISHED'], ['FIN_WAIT_1', 'CLOSE_WAIT'], ['FIN_WAIT_2', 'CLOSE_WAIT'], ['FIN_WAIT_2', 'LAST_ACK'], ['TIME_WAIT', 'LAST_ACK'], ['TIME_WAIT', 'CLOSED'], ['CLOSED', 'CLOSED']] } },
      { input: { scenario: 'simultaneous' }, expect: { trace: [['CLOSED', 'LISTEN'], ['SYN_SENT', 'LISTEN'], ['SYN_SENT', 'SYN_RCVD'], ['ESTABLISHED', 'SYN_RCVD'], ['ESTABLISHED', 'ESTABLISHED'], ['FIN_WAIT_1', 'ESTABLISHED'], ['FIN_WAIT_1', 'FIN_WAIT_1'], ['CLOSING', 'FIN_WAIT_1'], ['CLOSING', 'CLOSING'], ['TIME_WAIT', 'CLOSING'], ['TIME_WAIT', 'TIME_WAIT'], ['CLOSED', 'TIME_WAIT'], ['CLOSED', 'CLOSED']] } },
      { input: { scenario: 'server-first' }, expect: { trace: [['CLOSED', 'LISTEN'], ['SYN_SENT', 'LISTEN'], ['SYN_SENT', 'SYN_RCVD'], ['ESTABLISHED', 'SYN_RCVD'], ['ESTABLISHED', 'ESTABLISHED'], ['ESTABLISHED', 'FIN_WAIT_1'], ['CLOSE_WAIT', 'FIN_WAIT_1'], ['CLOSE_WAIT', 'FIN_WAIT_2'], ['LAST_ACK', 'FIN_WAIT_2'], ['LAST_ACK', 'TIME_WAIT'], ['CLOSED', 'TIME_WAIT'], ['CLOSED', 'CLOSED']] } },
    ],
  });

  A.add({
    id: 'csma-cd-backoff', name: 'CSMA/CD binary exponential backoff (seeded)', domain: 'net', skill: 'net.physical', view: 'table', family: 'Medium access',
    summary: 'On a shared wire, stations listen before they talk (carrier sense). Two stations that start in the same slot collide, so both back off. Each collision doubles the range from which a random wait is drawn, so the retry times spread apart. After 16 collisions a station gives up. The random draws come from a fixed seed, so the same input always gives the same story. This is a 1-persistent model: a waiting station transmits in the first idle slot. Slots are abstract, and there is no propagation delay or inter-frame gap.',
    complexity: [['Slot time', 'the model uses one abstract slot; on 10 Mb/s Ethernet a slot is 51.2 microseconds'], ['Backoff range after k collisions', '0 to 2^min(k,10) - 1 slots'], ['Give-up limit', '16 attempts per frame'], ['Efficiency', 'falls as the number of stations grows']],
    code: ['every station has a frame at slot 0 (attempts = 0)', 'T = earliest slot when a waiting station may transmit (channel idle)', '  if exactly one station transmits at T: it succeeds and holds the channel', '  if two or more transmit at T: collision, the channel is jammed for 1 slot', '    each collider: attempts += 1; if attempts = 16 give up', '    else draw u, K = floor(u x 2^min(attempts,10)); retry at T + 1 + K', 'repeat until every station has succeeded or given up', 'done: order of success, collisions, failures, end of the last frame'],
    inputs: [
      { key: 'stations', label: 'Stations with a frame ready', type: 'int', default: '2', lo: 1, hi: 6 },
      { key: 'frame', label: 'Frame length (slots)', type: 'int', default: '2', lo: 1, hi: 5 },
      { key: 'seed', label: 'Random seed', type: 'int', default: '1', lo: 1, hi: 99999 },
    ],
    presets: [{ label: 'Three stations', values: { stations: '3', frame: '2', seed: '7' } }, { label: 'Six stations', values: { stations: '6', frame: '1', seed: '3' } }],
    run({ stations, frame, seed }) { return csmaRun(stations, frame, seed); },
    gen(r) { return { stations: ri(r, 1, 4), frame: ri(r, 1, 3), seed: ri(r, 1, 500) }; },
    tests: [
      { input: { stations: 2, frame: 2, seed: 1 }, expect: { order: [2, 1], collisions: 2, failed: [], end: 6 } },
      { input: { stations: 1, frame: 2, seed: 1 }, expect: { order: [1], collisions: 0, failed: [], end: 2 } },
      { input: { stations: 1, frame: 5, seed: 9 }, expect: { order: [1], collisions: 0, failed: [], end: 5 } },
    ],
  });

  A.add({
    id: 'spanning-tree', name: 'Spanning tree protocol: root bridge and port roles', domain: 'net', skill: 'net.switching', view: 'graph', family: 'Switching',
    summary: 'Redundant links between switches create loops, and a broadcast frame on a loop circles forever, flooding the network. The spanning tree protocol chooses one root bridge (the lowest ID), gives each other bridge one root port (its cheapest way to the root), and makes one end of every other link designated and the other end blocked. The forwarding links form a tree with no loops. This lab uses names as bridge IDs and leaves out BPDUs, timers and port IDs, so it shows the idea of IEEE 802.1D rather than the whole protocol.',
    complexity: [['Root choice', 'lowest bridge ID wins'], ['Work to compute', 'a shortest-path calculation from the root'], ['Failure response', 'recomputed after a link change (slow in classic STP)']],
    code: ['root = the bridge with the lowest ID (here, the lowest name)', 'cost[b] = least path cost from the root to b', 'for each non-root bridge b: root port = link to the neighbour p with cost[p] + link cost = cost[b] (ties: lowest p)', 'for each link that is not a root link:', '  the end with the lower (cost, ID) is designated and forwards', '  the other end is blocked', 'done: root links forward; blocked links are listed'],
    inputs: [{ key: 'edges', label: 'Links between bridges (A-B 4 means cost 4)', type: 'edges', default: 'A-B 4, A-C 2, B-C 1, B-D 3, C-D 5', max: 12 }],
    presets: [{ label: 'Four-bridge ring', values: { edges: 'A-B 1, B-C 1, C-D 1, D-A 1' } }, { label: 'Equal costs (triangle)', values: { edges: 'A-B 1, B-C 1, A-C 1' } }],
    run({ edges }) { return stpRun(edges); },
    gen(r) {
      const n = ri(r, 2, 5), names = NAMES.slice(0, n), e = [], have = {};
      for (let i = 1; i < n; i++) { const p = Math.floor(r() * i); e.push([names[p], names[i], ri(r, 1, 5)]); have[pairKey(names[p], names[i])] = true; }
      for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (!have[pairKey(names[a], names[b])] && r() < 0.3) e.push([names[a], names[b], ri(r, 1, 5)]);
      return { edges: e };
    },
    tests: [
      { input: { edges: [['A', 'B', 4], ['A', 'C', 2], ['B', 'C', 1], ['B', 'D', 3], ['C', 'D', 5]] }, expect: { root: 'A', rootPorts: { B: 'C', C: 'A', D: 'B' }, blocked: [['A', 'B'], ['C', 'D']] } },
      { input: { edges: [['A', 'B', 1], ['B', 'C', 1], ['A', 'C', 1]] }, expect: { root: 'A', rootPorts: { B: 'A', C: 'A' }, blocked: [['B', 'C']] } },
      { input: { edges: [['A', 'B', 1], ['B', 'C', 1], ['C', 'D', 1], ['D', 'A', 1]] }, expect: { root: 'A', rootPorts: { B: 'A', C: 'B', D: 'A' }, blocked: [['C', 'D']] } },
      { input: { edges: [['A', 'B', 7]] }, expect: { root: 'A', rootPorts: { B: 'A' }, blocked: [] } },
      { input: { edges: [] }, expect: { root: null, rootPorts: {}, blocked: [] } },
    ],
  });

  A.add({
    id: 'mac-learning', name: 'Switch MAC learning and flooding', domain: 'net', skill: 'net.switching', view: 'table', family: 'Switching',
    summary: 'A switch does not know which host is behind which port at first. It learns by reading the source address of each frame and recording the port it came in on. If the destination is known, the frame goes out only that port. If not, the switch floods it to every other port. A frame whose destination is on the arrival port is filtered (dropped), because the other hosts there already heard it. This lab never ages entries out, though real switches do.',
    complexity: [['Lookup', 'O(1) expected (a hash table of MAC addresses)'], ['Table size', 'one entry per learned address'], ['Weakness', 'unknown destinations are flooded; entries should age out']],
    code: ['for each frame from host S arriving on port p:', '  learn: table[S] = p (replace any old entry)', '  if the destination D is known: send to its port, unless that is p (then filter)', '  else: flood to every port except p', 'send the copies on the chosen ports', 'done: the table holds what the switch has learned'],
    inputs: [
      { key: 'hosts', label: 'Hosts and their ports (A:1, B:2)', type: 'text', default: 'A:1, B:2, C:3', max: 60 },
      { key: 'traffic', label: 'Frames in order (A>B, B>A)', type: 'text', default: 'A>B, B>A, C>A, A>C, B>C, C>B, A>C, B>A', max: 80 },
    ],
    presets: [{ label: 'Same port (filter)', values: { hosts: 'A:1, B:1', traffic: 'A>B, B>A' } }, { label: 'Unknown then known', values: { hosts: 'A:1, B:2, C:3', traffic: 'A>B, B>A, C>B' } }],
    run({ hosts, traffic }) { return macRun(hosts, traffic); },
    gen(r) {
      const n = ri(r, 2, 4), names = NAMES.slice(0, n);
      const hosts = names.map((h) => `${h}:${ri(r, 1, 3)}`).join(', ');
      const t = [];
      const k = ri(r, 1, 5);
      for (let i = 0; i < k; i++) { const a = Math.floor(r() * n); let b = Math.floor(r() * n); if (b === a) b = (a + 1) % n; t.push(`${names[a]}>${names[b]}`); }
      return { hosts, traffic: t.join(', ') };
    },
    tests: [
      { input: { hosts: 'A:1, B:2, C:3', traffic: 'A>B, B>A, C>A, A>C' }, expect: { out: [[2, 3], [1], [1], [3]], table: { A: 1, B: 2, C: 3 } } },
      { input: { hosts: 'A:1, B:1', traffic: 'A>B, B>A' }, expect: { out: [[], []], table: { A: 1, B: 1 } } },
      { input: { hosts: 'A:1, B:2, C:3', traffic: 'A>B, B>A, C>B' }, expect: { out: [[2, 3], [1], [2]], table: { A: 1, B: 2, C: 3 } } },
      { input: { hosts: 'A:1, B:2', traffic: '' }, expect: { out: [], table: {} } },
    ],
  });

  A.add({
    id: 'arp', name: 'ARP resolution and cache', domain: 'net', skill: 'net.addressing', view: 'table', family: 'Addressing',
    summary: 'To send a packet to an IP address on the local network, a host needs the matching MAC address. It broadcasts an ARP request asking who has that IP, and the owner replies. The answer is cached for a limited time, so later packets need no broadcast. An entry expires after its time to live, and a silent host leaves nothing in the cache. An entry is valid only before its expiry time, so a lookup at that exact time is a miss.',
    complexity: [['Lookup with a valid entry', 'O(1), no network traffic'], ['Lookup without one', 'one broadcast and one reply'], ['Cache entry lifetime', 'the time to live, in ticks']],
    code: ['for each lookup at time t for host h:', '  if h has an entry and t is before its expiry: answer from the cache (hit)', '  else: remove any stale entry; broadcast an ARP request for h', '    if h replies: store the reply, expiry = t + ttl (request)', '    if h stays silent: store nothing (no-reply)', 'done: outcome of every lookup and the broadcast count'],
    inputs: [
      { key: 'lookups', label: 'Lookups in time order (0 B, 3 B)', type: 'text', default: '0 B, 3 B, 10 B, 11 C, 12 C, 13 B, 25 B, 26 C', max: 80 },
      { key: 'ttl', label: 'Entry lifetime (ticks)', type: 'int', default: '10', lo: 1, hi: 30 },
      { key: 'silent', label: 'Hosts that never reply (comma list)', type: 'text', default: '', max: 40 },
    ],
    presets: [{ label: 'Expiry', values: { lookups: '0 B, 10 B', ttl: '10', silent: '' } }, { label: 'Silent host', values: { lookups: '0 C, 1 C', ttl: '5', silent: 'C' } }],
    run({ lookups, ttl, silent }) { return arpRun(lookups, ttl, silent); },
    gen(r) {
      const k = ri(r, 1, 5), names = ['A', 'B', 'C'];
      let t = 0; const parts = [];
      for (let i = 0; i < k; i++) { t += ri(r, 0, 6); parts.push(`${t} ${pick(r, names)}`); }
      return { lookups: parts.join(', '), ttl: ri(r, 1, 6), silent: r() < 0.3 ? 'C' : '' };
    },
    tests: [
      { input: { lookups: '0 B, 3 B, 10 B, 11 C, 12 C', ttl: 10, silent: '' }, expect: { outcomes: ['request', 'hit', 'request', 'request', 'hit'], broadcasts: 3 } },
      { input: { lookups: '0 C, 1 C', ttl: 5, silent: 'C' }, expect: { outcomes: ['no-reply', 'no-reply'], broadcasts: 2 } },
      { input: { lookups: '0 B, 5 B', ttl: 5, silent: '' }, expect: { outcomes: ['request', 'request'], broadcasts: 2 } },
      { input: { lookups: '', ttl: 3, silent: '' }, expect: { outcomes: [], broadcasts: 0 } },
    ],
  });

  A.add({
    id: 'nat-pat', name: 'NAT with port translation', domain: 'net', skill: 'net.addressing', view: 'table', family: 'Addressing',
    summary: 'Many private hosts share one public IP address. This lab keeps one mapping per private address and port, whatever the remote host (endpoint-independent mapping). Port address translation (PAT) rewrites the source of each outbound packet to the public address and a fresh public port, and records the pair. A reply to that public port is rewritten back to the private host. A reply to a port with no mapping has nowhere to go, so it is dropped.',
    complexity: [['Mapping lookup', 'O(1) with a hash table'], ['Limit', 'about 64 thousand public ports per address'], ['Unsolicited inbound', 'dropped when no mapping exists']],
    code: ['outbound packet from private S to remote D:', '  if S has no mapping: give it the next free public port and record it', '  rewrite the source to public:port and forward it', 'inbound packet from remote R to public:port P:', '  if P is mapped to a private host: rewrite the destination back and forward', '  else: drop the packet'],
    inputs: [{ key: 'packets', label: 'Packets in order (out S D, in R P)', type: 'text', default: 'out 10.0.0.5:5000 8.8.8.8:53, out 10.0.0.6:5000 8.8.8.8:53, in 8.8.8.8:53 203.0.113.1:40001, in 8.8.8.8:53 203.0.113.1:40000, out 10.0.0.5:5000 1.1.1.1:443, in 1.1.1.1:443 203.0.113.1:40009, out 10.0.0.6:5000 1.1.1.1:443, in 8.8.8.8:53 203.0.113.1:40000', max: 300 }],
    presets: [{ label: 'Unsolicited inbound', values: { packets: 'in 8.8.8.8:53 203.0.113.1:40000' } }, { label: 'Same host, two servers', values: { packets: 'out 10.0.0.1:1 a:1, out 10.0.0.1:1 b:2' } }],
    run({ packets }) { return natRun(packets); },
    gen(r) {
      const k = ri(r, 2, 4), parts = [];
      for (let i = 0; i < k; i++) {
        if (r() < 0.6) parts.push(`out 10.0.0.${ri(r, 5, 6)}:5000 8.8.8.8:53`);
        else parts.push(`in 8.8.8.8:53 203.0.113.1:${40000 + ri(r, 0, 2)}`);
      }
      return { packets: parts.join(', ') };
    },
    tests: [
      { input: { packets: 'out 10.0.0.5:5000 8.8.8.8:53, out 10.0.0.6:5000 8.8.8.8:53, in 8.8.8.8:53 203.0.113.1:40001, in 8.8.8.8:53 203.0.113.1:40000, out 10.0.0.5:5000 1.1.1.1:443, in 1.1.1.1:443 203.0.113.1:40009' }, expect: { out: ['203.0.113.1:40000 -> 8.8.8.8:53', '203.0.113.1:40001 -> 8.8.8.8:53', '8.8.8.8:53 -> 10.0.0.6:5000', '8.8.8.8:53 -> 10.0.0.5:5000', '203.0.113.1:40000 -> 1.1.1.1:443', 'drop'], mappings: { '10.0.0.5:5000': 40000, '10.0.0.6:5000': 40001 } } },
      { input: { packets: 'in 8.8.8.8:53 203.0.113.1:40000' }, expect: { out: ['drop'], mappings: {} } },
      { input: { packets: 'out 10.0.0.1:1 a:1, out 10.0.0.1:1 b:2' }, expect: { out: ['203.0.113.1:40000 -> a:1', '203.0.113.1:40000 -> b:2'], mappings: { '10.0.0.1:1': 40000 } } },
      { input: { packets: '' }, expect: { out: [], mappings: {} } },
    ],
  });

  A.add({
    id: 'dns-resolution', name: 'Iterative DNS resolution', domain: 'net', skill: 'net.app', view: 'tree', family: 'Application',
    summary: 'A resolver turns a name into an address by asking servers in turn. In iterative resolution it asks the root first, which does not know the answer but refers it to the server for the top-level domain. That server refers it further down, until an authoritative server for the zone holds the record or says the name does not exist. The tree shows which servers were asked.',
    complexity: [['Queries per name', 'one per server asked (three in the default run: root, the com server, the example.com server)'], ['Caching', 'real resolvers cache answers and referrals; this model does not'], ['Failure', 'NXDOMAIN when no server holds the name']],
    code: ['server = root; ask it for the name', 'if the server is authoritative for a zone: answer with the record, or NXDOMAIN', 'else if it has a delegation for a suffix of the name: refer to that server', 'else: NXDOMAIN (no server to refer to)', 'the resolver asks the referred server and repeats', 'done: status, address and the servers asked'],
    inputs: [{ key: 'name', label: 'Name to resolve', type: 'text', default: 'www.example.com', max: 40 }],
    presets: [{ label: 'Unknown host in a zone', values: { name: 'nope.example.com' } }, { label: 'Another top-level domain', values: { name: 'www.example.org' } }],
    run({ name }) { return dnsRun(name); },
    gen(r) { return { name: pick(r, ['www.example.com', 'mail.example.com', 'www.example.org', 'nope.example.com', 'site.test']) }; },
    tests: [
      { input: { name: 'www.example.com' }, expect: { status: 'NOERROR', address: '192.0.2.10', asked: ['root', 'tld-com', 'ns1.example.com'] } },
      { input: { name: 'nope.example.com' }, expect: { status: 'NXDOMAIN', address: null, asked: ['root', 'tld-com', 'ns1.example.com'] } },
      { input: { name: 'site.test' }, expect: { status: 'NXDOMAIN', address: null, asked: ['root'] } },
      { input: { name: 'www.example.org' }, expect: { status: 'NOERROR', address: '192.0.2.80', asked: ['root', 'tld-org', 'ns1.example.org'] } },
    ],
  });

  A.add({
    id: 'token-bucket', name: 'Token bucket rate limiting', domain: 'net', skill: 'net.transport', view: 'table', family: 'Traffic shaping',
    summary: 'A token bucket holds up to a fixed number of tokens and refills at a steady rate. A packet may go out only if it can spend as many tokens as its size, so short bursts are allowed up to the bucket size while the long-run rate stays at the refill rate. Packets that find too few tokens are dropped here, which is the policing version of the rule. A shaper would delay them instead, and this lab does not.',
    complexity: [['Work per packet', 'O(1)'], ['Long-run rate', 'the refill rate'], ['Largest burst', 'the bucket size']],
    code: ['tokens = burst (the bucket starts full); last = 0', 'for each arrival at time t with size s:', '  tokens = min(burst, tokens + rate x (t - last)); last = t', '  if s <= tokens: tokens -= s; accept', '  else: drop the packet', 'done: accepted and dropped arrivals, tokens left'],
    inputs: [
      { key: 'burst', label: 'Bucket size (tokens)', type: 'int', default: '4', lo: 1, hi: 20 },
      { key: 'rate', label: 'Refill (tokens per tick)', type: 'int', default: '1', lo: 1, hi: 5 },
      { key: 'arrivals', label: 'Packets as time:size', type: 'text', default: '0:3, 1:2, 2:4, 6:1, 6:1, 7:2, 8:1, 9:3', max: 80 },
    ],
    presets: [{ label: 'Burst then drop', values: { burst: '3', rate: '1', arrivals: '0:2, 0:2, 0:2, 4:3' } }, { label: 'Steady traffic', values: { burst: '2', rate: '2', arrivals: '0:1, 1:2, 2:2' } }],
    run({ burst, rate, arrivals }) { return tokenRun(burst, rate, arrivals); },
    gen(r) {
      const k = ri(r, 1, 6), parts = [];
      let t = 0;
      for (let i = 0; i < k; i++) { t += ri(r, 0, 3); parts.push(`${t}:${ri(r, 1, 4)}`); }
      return { burst: ri(r, 1, 6), rate: ri(r, 1, 3), arrivals: parts.join(', ') };
    },
    tests: [
      { input: { burst: 4, rate: 1, arrivals: '0:3, 1:2, 2:4, 6:1, 6:1' }, expect: { accepted: [0, 1, 3, 4], dropped: [2], tokens: 2 } },
      { input: { burst: 2, rate: 1, arrivals: '0:5' }, expect: { accepted: [], dropped: [0], tokens: 2 } },
      { input: { burst: 3, rate: 2, arrivals: '0:3, 1:4, 2:1' }, expect: { accepted: [0, 2], dropped: [1], tokens: 2 } },
      { input: { burst: 3, rate: 1, arrivals: '' }, expect: { accepted: [], dropped: [], tokens: 3 } },
    ],
  });

  A.add({
    id: 'leaky-bucket', name: 'Leaky bucket traffic shaping', domain: 'net', skill: 'net.transport', view: 'table', family: 'Traffic shaping',
    summary: 'A leaky bucket smooths bursty input into a steady output. Packets join a queue, and the link drains the queue at one unit per tick, so the output rate never exceeds the link rate. If the packet does not fit beside the unsent work already in the bucket, it is dropped. The lab counts all unsent units, including the rest of the packet now being sent. The queue is what turns a burst into a steady stream.',
    complexity: [['Work per packet', 'O(1) with the busy-until time'], ['Output rate', 'one unit per tick, fixed'], ['Delay', 'grows with the backlog']],
    code: ['busy = 0 (the link is free); the bucket holds at most capacity units', 'for each arrival at time t with size s:', '  backlog = max(0, busy - t)', '  if backlog + s > capacity: drop the packet', '  else: start = max(t, busy); finish = start + s; busy = finish', 'done: sent packets (start, finish) and dropped arrivals'],
    inputs: [
      { key: 'capacity', label: 'Bucket capacity (units)', type: 'int', default: '6', lo: 1, hi: 30 },
      { key: 'arrivals', label: 'Packets as time:size', type: 'text', default: '0:3, 1:2, 2:4, 3:1, 9:5, 10:2, 12:3, 13:1', max: 80 },
    ],
    presets: [{ label: 'Burst smoothed', values: { capacity: '10', arrivals: '0:4, 0:4, 0:4' } }, { label: 'Overflow', values: { capacity: '2', arrivals: '0:2, 0:1' } }],
    run({ capacity, arrivals }) { return leakyRun(capacity, arrivals); },
    gen(r) {
      const k = ri(r, 1, 5), parts = [];
      let t = 0;
      for (let i = 0; i < k; i++) { t += ri(r, 0, 3); parts.push(`${t}:${ri(r, 1, 4)}`); }
      return { capacity: ri(r, 2, 8), arrivals: parts.join(', ') };
    },
    tests: [
      { input: { capacity: 6, arrivals: '0:3, 1:2, 2:4, 3:1, 9:5' }, expect: { sent: [[0, 0, 3], [1, 3, 5], [3, 5, 6], [4, 9, 14]], dropped: [2] } },
      { input: { capacity: 2, arrivals: '0:2, 0:1' }, expect: { sent: [[0, 0, 2]], dropped: [1] } },
      { input: { capacity: 3, arrivals: '0:3, 3:3' }, expect: { sent: [[0, 0, 3], [1, 3, 6]], dropped: [] } },
      { input: { capacity: 3, arrivals: '' }, expect: { sent: [], dropped: [] } },
    ],
  });
})();

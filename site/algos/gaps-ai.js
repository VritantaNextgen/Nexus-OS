/* Algorithm Lab, group "gaps-ai": machine-learning and data-preparation entries.
   Contract: docs/ALGO_BRIEF.md. Conventions for every entry: docs/algo_specs/gaps-ai.md.
   Every model uses a tiny fixed dataset typed as text, fixed starting values, a fixed number of
   steps and a fixed learning rate, so each run is deterministic. */
(function () {
  'use strict';
  const A = (typeof window !== 'undefined' ? window : globalThis).NXALGO;
  const { H } = A;

  // Results are rounded only at the very end of a run: Math.round(x * 1e4) / 1e4.
  const R4 = (x) => (x === null || x === undefined || !Number.isFinite(x) ? x : Math.round(x * 1e4) / 1e4);
  const sig = (z) => 1 / (1 + Math.exp(-z));
  // Probabilities are kept away from 0 and 1 only inside the logarithm of a loss.
  const clampP = (p) => Math.min(1 - 1e-12, Math.max(1e-12, p));

  // "x y; x y" -> [[x, y], ...]. Empty pieces are skipped.
  function pairs(s, what) {
    return String(s).split(';').map((p) => p.trim()).filter(Boolean).map((p) => {
      const t = p.split(/\s+/);
      if (t.length !== 2 || t.some((v) => !Number.isFinite(Number(v)))) throw new Error(`${what}: write each sample as "x y", separated by semicolons`);
      return [Number(t[0]), Number(t[1])];
    });
  }
  // "x1 x2 t; ..." -> [[x1, x2, t], ...] with t between 0 and 1.
  function triples(s) {
    return String(s).split(';').map((p) => p.trim()).filter(Boolean).map((p) => {
      const t = p.split(/\s+/);
      if (t.length !== 3 || t.some((v) => !Number.isFinite(Number(v)))) throw new Error('Samples: write each sample as "x1 x2 t", separated by semicolons');
      const target = Number(t[2]);
      if (target < 0 || target > 1) throw new Error('Samples: the target t must be between 0 and 1');
      return [Number(t[0]), Number(t[1]), target];
    });
  }
  // "1 2; 3 4" -> [[1, 2], [3, 4]]. Every row must have the same width.
  function matrix(s, what) {
    const rows = String(s).split(';').map((p) => p.trim()).filter(Boolean).map((p) => p.split(/\s+/).map(Number));
    if (rows.some((r) => r.some((v) => !Number.isFinite(v)))) throw new Error(`${what}: numbers only, rows separated by semicolons`);
    if (rows.some((r) => r.length !== rows[0].length)) throw new Error(`${what}: every row needs the same number of values`);
    return rows;
  }

  /* ================= 1. Logistic regression ================= */
  A.add({
    id: 'logistic-regression', name: 'Logistic regression by gradient descent', domain: 'swe', skill: 'swe.cloud_ai', view: 'table', family: 'Model training',
    summary: 'Logistic regression predicts the chance that a yes-or-no label is 1. It forms the weighted sum w·x + b, then squashes it into a probability with the sigmoid curve. Gradient descent nudges w and b a little, by the learning rate (the step size) times the gradient, in the direction that lowers the cross-entropy loss. That loss punishes confident wrong answers heavily. An epoch is one full pass over the samples, followed by exactly one update, so every step can be followed by hand.',
    complexity: [['Time per epoch', 'O(n) for n samples'], ['Extra space', 'O(1): two weights and one loss value'], ['Loss', 'cross-entropy: convex in w and b, so there is one lowest point; a learning rate that is too large can still overshoot it']],
    code: [
      'for each epoch:',
      '  p_i = sigmoid(w · x_i + b) for every sample',
      '  loss = mean of −(y·ln p + (1 − y)·ln(1 − p))',
      '  gw = mean((p_i − y_i) · x_i);  gb = mean(p_i − y_i)',
      '  w = w − lr · gw;  b = b − lr · gb   (both use the old values)',
      'done: w and b define the probability curve',
    ],
    inputs: [
      { key: 'data', label: 'Samples: "x y; x y" (y is 0 or 1)', type: 'text', default: '1 0; 2 0; 3 1; 4 1', max: 80 },
      { key: 'init', label: 'Starting w and b', type: 'numbers', default: '0 0', min: 2, max: 2, lo: -3, hi: 3 },
      { key: 'lr', label: 'Learning rate', type: 'numbers', default: '0.5', min: 1, max: 1, lo: 0.01, hi: 3 },
      { key: 'epochs', label: 'Epochs', type: 'int', default: '6', lo: 0, hi: 40 },
    ],
    presets: [
      { label: 'Slow learning rate', values: { lr: '0.05', epochs: '12' } },
      { label: 'Starts far off', values: { init: '3 -3', epochs: '10' } },
      { label: 'Classes overlap', values: { data: '1 0; 2 1; 3 0; 4 1; 5 1', epochs: '8' } },
    ],
    run({ data, init, lr, epochs }) {
      const S = pairs(data, 'Samples');
      S.forEach(([, y]) => { if (y !== 0 && y !== 1) throw new Error('Samples: each label must be 0 or 1'); });
      const n = S.length, rate = lr[0], frames = [], losses = [];
      let w = init[0], b = init[1];
      const T = (wc, bc, hl) => ({
        view: 'table',
        cols: ['x', 'y', 'p = σ(w·x + b)', 'p − y'],
        rows: S.map(([x, y]) => { const p = sig(wc * x + bc); return [x, y, R4(p), R4(p - y)]; }),
        rowLabels: S.map((_, i) => `sample ${i + 1}`),
        corner: 'sample',
        hl: hl || {},
        also: [{ view: 'table', title: 'Parameters', cols: ['w', 'b'], rows: [[R4(wc), R4(bc)]] }],
      });
      if (!n) {
        frames.push({ line: -1, note: 'There are no samples, so nothing can be learned. w and b stay as they started.', view: 'table', cols: ['x', 'y', 'p', 'p − y'], rows: [], hl: {} });
        frames.push({ line: 5, note: `Done: w = ${R4(w)} and b = ${R4(b)}, unchanged.`, view: 'table', cols: ['x', 'y', 'p', 'p − y'], rows: [], hl: {} });
        return { frames, result: { w: R4(w), b: R4(b), losses: [] } };
      }
      frames.push(Object.assign({ line: -1, note: `Start with w = ${R4(w)} and b = ${R4(b)}. Each epoch uses every sample once, then makes one update.` }, T(w, b)));
      for (let e = 1; e <= epochs; e++) {
        frames.push(Object.assign({ line: 1, note: `Epoch ${e}: compute p = σ(w·x + b) for each sample with the current w and b.` }, T(w, b)));
        let sum = 0;
        S.forEach(([x, y]) => { const p = clampP(sig(w * x + b)); sum += -(y * Math.log(p) + (1 - y) * Math.log(1 - p)); });
        const L = sum / n;
        losses.push(L);
        frames.push(Object.assign({ line: 2, note: `Loss ${R4(L)}: the average cross-entropy. A confident wrong answer costs far more than an unsure one.` }, T(w, b)));
        let gw = 0, gb = 0;
        S.forEach(([x, y]) => { const d = sig(w * x + b) - y; gw += d * x; gb += d; });
        gw /= n; gb /= n;
        frames.push(Object.assign({ line: 3, note: `Gradient: gw = ${R4(gw)} and gb = ${R4(gb)}. A positive gradient means the loss rises as that value rises, so the update moves it the other way.` }, T(w, b)));
        w = w - rate * gw;
        b = b - rate * gb;
        frames.push(Object.assign({ line: 4, note: `Update: w = ${R4(w)}, b = ${R4(b)}. Each one moved by the learning rate times its gradient.` }, T(w, b)));
      }
      frames.push(Object.assign({ line: 5, note: `Done after ${epochs} epochs: w = ${R4(w)}, b = ${R4(b)}. The curve is σ(w·x + b).` }, T(w, b)));
      return { frames, result: { w: R4(w), b: R4(b), losses: losses.map(R4) } };
    },
    gen(r) {
      const n = 2 + Math.floor(r() * 4), parts = [];
      for (let i = 0; i < n; i++) {
        const x = Math.round((r() * 4 - 2) * 10) / 10;
        const y = r() < 0.5 ? 0 : 1;
        parts.push(`${x} ${y}`);
      }
      return {
        data: parts.join('; '),
        init: [Math.round((r() * 4 - 2) * 100) / 100, Math.round((r() * 4 - 2) * 100) / 100],
        lr: [Math.round((0.1 + r() * 1.4) * 100) / 100],
        epochs: 1 + Math.floor(r() * 6),
      };
    },
    tests: [
      { input: { data: '1 0; 2 1', init: [0, 0], lr: [1], epochs: 1 }, expect: { w: 0.25, b: 0, losses: [0.6931] } },
      { input: { data: '1 0; 2 1', init: [0.7, -0.2], lr: [1], epochs: 0 }, expect: { w: 0.7, b: -0.2, losses: [] } },
      { input: { data: '', init: [0.3, 0.1], lr: [0.5], epochs: 3 }, expect: { w: 0.3, b: 0.1, losses: [] } },
    ],
  });

  /* ================= 2. One-hot encoding ================= */
  A.add({
    id: 'one-hot-encoding', name: 'One-hot encoding', domain: 'swe', skill: 'swe.cloud_ai', view: 'table', family: 'Data preparation',
    summary: 'Most models need numbers, so a category such as "red" must be turned into numbers first. One-hot encoding gives each category its own column. The row for an item holds a 1 in the column of its category and 0 everywhere else. Categories take their columns in the order they first appear, so the same input always gives the same layout, and no category is treated as bigger or smaller than another.',
    complexity: [['Time', 'O(n × k) for n items and k categories'], ['Space', 'O(n × k) for the output matrix'], ['Order', 'columns follow first appearance, so the encoding is repeatable']],
    code: [
      'categories = []   (empty list)',
      'for each value v, in order:',
      '  if v is not in categories: append v (first seen = next column)',
      '  row = k zeros; set the column of v to 1',
      'done: categories name the columns, rows are the encoding',
    ],
    inputs: [{ key: 'values', label: 'Values, separated by commas', type: 'text', default: 'red, green, red, blue', max: 60 }],
    presets: [
      { label: 'One value repeated', values: { values: 'cat, cat, cat' } },
      { label: 'Empty list', values: { values: '' } },
    ],
    run({ values }) {
      const items = String(values).split(',').map((s) => s.trim()).filter((s) => s !== '');
      const cats = [], done = [], frames = [];
      const grid = () => done.map((v) => cats.map((c) => (c === v ? 1 : 0)));
      const snap = (line, note, hl) => frames.push({ line, note, view: 'table', cols: cats.slice(), rows: grid(), rowLabels: done.slice(), corner: 'value', hl: hl || {} });
      snap(0, items.length ? `Start with empty lists. There are ${items.length} values to encode.` : 'There are no values, so there is nothing to encode.');
      items.forEach((v) => {
        snap(1, `Next value is "${v}".`);
        if (!cats.includes(v)) {
          cats.push(v);
          snap(2, `"${v}" is new, so it gets column ${cats.length}. Earlier rows gain a 0 in that column.`);
        } else {
          snap(2, `"${v}" already has column ${cats.indexOf(v) + 1}, so no new column is needed.`);
        }
        done.push(v);
        const r = done.length - 1, c = cats.indexOf(v);
        snap(3, `Set column ${c + 1} of this row to 1. The other columns stay 0, so each row has exactly one 1.`, { [`${r},${c}`]: 'write' });
      });
      snap(4, items.length ? `Done: ${cats.length} categories and ${items.length} rows. Each row has exactly one 1.` : 'Done: nothing to encode.');
      return { frames, result: { categories: cats.slice(), rows: grid() } };
    },
    gen(r) {
      const pool = ['red', 'green', 'blue', 'cat', 'dog'], k = 1 + Math.floor(r() * 6), out = [];
      for (let i = 0; i < k; i++) out.push(pool[Math.floor(r() * pool.length)]);
      return { values: out.join(', ') };
    },
    tests: [
      { input: { values: 'red, green, red' }, expect: { categories: ['red', 'green'], rows: [[1, 0], [0, 1], [1, 0]] } },
      { input: { values: '' }, expect: { categories: [], rows: [] } },
      { input: { values: 'solo' }, expect: { categories: ['solo'], rows: [[1]] } },
      { input: { values: 'b, a, b, c' }, expect: { categories: ['b', 'a', 'c'], rows: [[1, 0, 0], [0, 1, 0], [1, 0, 0], [0, 0, 1]] } },
    ],
  });

  /* ================= 3. Train, validation and test split with k-fold ================= */
  A.add({
    id: 'k-fold-split', name: 'Train, validation and test split with k-fold cross-validation', domain: 'swe', skill: 'swe.cloud_ai', view: 'table', family: 'Data preparation',
    summary: 'Before you trust a model you must score it on data it never saw. Set aside a test set first and do not touch it while you tune. Split the rest into k folds. Each fold takes a turn as the validation set while the other folds train the model, and the k scores are then averaged. This lab builds only the index lists. The folds are contiguous blocks with no shuffling, so the same input always gives the same split. Real projects usually shuffle first, because contiguous folds can be unfair when the data is sorted in some way.',
    complexity: [['Time', 'O(n)'], ['Space', 'O(n) for the index lists'], ['Each pool item', 'is validated once and used for training k − 1 times']],
    code: [
      'test = the last testSize items (never used to train or tune)',
      'pool = the other m = n − testSize items, in order',
      'base = m ÷ k (rounded down); the first (m mod k) folds get one extra item',
      'for each fold f:',
      '  validation = fold f;  training = the other folds of the pool',
      'done: every pool item is validated exactly once',
    ],
    inputs: [
      { key: 'n', label: 'Items (n)', type: 'int', default: '10', lo: 2, hi: 12 },
      { key: 'k', label: 'Folds (k)', type: 'int', default: '3', lo: 2, hi: 6 },
      { key: 'testSize', label: 'Items held out as the test set', type: 'int', default: '2', lo: 0, hi: 4 },
    ],
    presets: [
      { label: 'Test set held out, k = 4', values: { n: '12', k: '4', testSize: '3' } },
      { label: 'One item per fold (leave-one-out)', values: { n: '5', k: '5', testSize: '0' } },
    ],
    run({ n, k, testSize }) {
      const m = n - testSize;
      if (m < k) throw new Error('Not enough items: n minus the test size must be at least k');
      const test = [];
      for (let i = m; i < n; i++) test.push(i);
      const base = Math.floor(m / k), extra = m % k, folds = [];
      let start = 0;
      for (let f = 0; f < k; f++) {
        const size = base + (f < extra ? 1 : 0), fold = [];
        for (let i = start; i < start + size; i++) fold.push(i);
        folds.push(fold);
        start += size;
      }
      const frames = [];
      const cols = Array.from({ length: n }, (_, i) => String(i));
      const tbl = (rows, labels, hl) => ({ view: 'table', cols, rows, rowLabels: labels, corner: 'split', hl: hl || {} });
      const owner = (i) => (i >= m ? 'test' : `fold ${folds.findIndex((fo) => fo.includes(i)) + 1}`);
      const ownerRow = Array.from({ length: n }, (_, i) => owner(i));
      frames.push(Object.assign({ line: -1, note: `The ${n} items are numbered 0 to ${n - 1} in their given order. This lab does not shuffle them, so the split is repeatable.` }, tbl([Array.from({ length: n }, (_, i) => String(i))], ['items'])));
      frames.push(Object.assign({ line: 0, note: testSize ? `Hold out the last ${testSize} items as the test set. Nothing trains or tunes on them.` : 'No test set: every item goes into the pool.' }, tbl([Array.from({ length: n }, (_, i) => (i >= m ? 'test' : 'pool'))], ['items'])));
      frames.push(Object.assign({ line: 2, note: `The ${m} pool items are split into ${k} contiguous folds of sizes ${folds.map((f) => f.length).join(', ')}.` }, tbl([ownerRow], ['item → fold'])));
      folds.forEach((fold, f) => {
        const rows = folds.map((fo) => Array.from({ length: n }, (_, i) => (i >= m ? 'test' : fo.includes(i) ? 'valid' : 'train')));
        const labs = folds.map((_, g) => `fold ${g + 1}`);
        const hlV = {}, hlT = {};
        fold.forEach((i) => { hlV[`${f},${i}`] = 'frontier'; });
        folds.forEach((fo, g) => { if (g !== f) fo.forEach((i) => { hlT[`${g},${i}`] = 'visited'; }); });
        frames.push(Object.assign({ line: 4, note: `Fold ${f + 1} is the validation set: items [${fold.join(', ')}] are scored. The test set is never used here.` }, tbl(rows, labs, hlV)));
        frames.push(Object.assign({ line: 4, note: `Training for this round uses the other pool folds (shaded). Fold ${f + 1} stays out of training.` }, tbl(rows, labs, hlT)));
      });
      frames.push(Object.assign({ line: 5, note: `Done: all ${m} pool items were validated once. Average the ${k} scores, then score the test set once at the end.` }, tbl([ownerRow], ['item → fold'])));
      return { frames, result: { test, folds } };
    },
    gen(r) {
      const n = 2 + Math.floor(r() * 11);
      const testSize = Math.floor(r() * (Math.min(4, n - 2) + 1));
      const m = n - testSize;
      const k = 2 + Math.floor(r() * (Math.min(6, m) - 1));
      return { n, k, testSize };
    },
    tests: [
      { input: { n: 10, k: 3, testSize: 2 }, expect: { test: [8, 9], folds: [[0, 1, 2], [3, 4, 5], [6, 7]] } },
      { input: { n: 5, k: 5, testSize: 0 }, expect: { test: [], folds: [[0], [1], [2], [3], [4]] } },
      { input: { n: 4, k: 2, testSize: 2 }, expect: { test: [2, 3], folds: [[0], [1]] } },
      { input: { n: 2, k: 2, testSize: 0 }, expect: { test: [], folds: [[0], [1]] } },
    ],
  });

  /* ================= 4. Backpropagation in a tiny neural network ================= */
  A.add({
    id: 'backprop', name: 'Backpropagation in a tiny neural network', domain: 'swe', skill: 'swe.cloud_ai', view: 'table', family: 'Neural networks',
    summary: 'The network has two inputs, two hidden sigmoid units and one sigmoid output, with no bias terms to keep the arithmetic short. Backpropagation first runs the network forward to get an output and a loss. Then it applies the chain rule backwards to measure how much each weight contributed to the error. Every weight then moves a little against its gradient. The samples are learned one at a time, and every intermediate value is shown, so you can check each one by hand.',
    complexity: [['Time per sample', 'O(number of weights)'], ['Space', 'O(number of weights) for the stored activations'], ['Loss', 'squared error: ½(o − t)² for each sample']],
    code: [
      'forward: h1 = σ(w11·x1 + w12·x2), h2 = σ(w21·x1 + w22·x2), o = σ(v1·h1 + v2·h2)',
      'loss = ½(o − t)²',
      'backward: δo = (o − t)·o·(1 − o);  δ1 = δo·v1·h1·(1 − h1);  δ2 = δo·v2·h2·(1 − h2)',
      'gradients: dv_j = δo·h_j;  dw_ji = δ_j·x_i',
      'update each weight: weight = weight − lr · gradient (all use the old weights)',
      'done: the final weights, after all passes',
    ],
    inputs: [
      { key: 'data', label: 'Samples: "x1 x2 t; ..." (t between 0 and 1)', type: 'text', default: '0 0 0; 0 1 1; 1 0 1; 1 1 1', max: 90 },
      { key: 'w0', label: 'Starting weights: w11 w12 w21 w22 v1 v2', type: 'numbers', default: '0.5 -0.4 0.3 0.8 -0.6 0.7', min: 6, max: 6, lo: -2, hi: 2 },
      { key: 'lr', label: 'Learning rate', type: 'numbers', default: '0.5', min: 1, max: 1, lo: 0.01, hi: 3 },
      { key: 'epochs', label: 'Passes over the samples', type: 'int', default: '3', lo: 0, hi: 20 },
    ],
    presets: [
      { label: 'The hand-checked case (zero weights)', values: { data: '0 0 1', w0: '0 0 0 0 0 0', lr: '1', epochs: '1' } },
      { label: 'One sample, several passes', values: { data: '1 1 1', epochs: '5' } },
      { label: 'No training (zero passes)', values: { epochs: '0' } },
    ],
    run({ data, w0, lr, epochs }) {
      const S = triples(data);
      const rate = lr[0], frames = [], losses = [];
      let W = w0.slice();
      const LAB = ['x1', 'x2', 'target t', 'z1 = w11·x1 + w12·x2', 'h1 = σ(z1)', 'z2 = w21·x1 + w22·x2', 'h2 = σ(z2)', 'zo = v1·h1 + v2·h2', 'o = σ(zo)', 'loss = ½(o − t)²', 'δo = (o − t)·o·(1 − o)', 'δ1 = δo·v1·h1·(1 − h1)', 'δ2 = δo·v2·h2·(1 − h2)', 'new weights'];
      const WCOLS = ['w11', 'w12', 'w21', 'w22', 'v1', 'v2'];
      const show = (v) => (typeof v === 'number' ? R4(v) : v);
      const band = (a, b, kind) => { const o = {}; for (let i = a; i <= b; i++) o[`${i},1`] = kind; return o; };
      const frame = (line, note, vals, upto, hl, wc) => frames.push({
        line, note, view: 'table', cols: ['quantity', 'value'],
        rows: LAB.map((lab, i) => [lab, i <= upto && vals[i] !== undefined ? show(vals[i]) : '·']),
        hl: hl || {},
        also: [{ view: 'table', title: 'Weights', cols: WCOLS, rows: [wc.map(R4)] }],
      });
      frame(-1, `Start with these six weights. Samples are learned one at a time: for each sample, run forward, then backward, then update.`, [], -1, {}, W);
      for (let pass = 1; pass <= epochs; pass++) {
        S.forEach(([x1, x2, t]) => {
          const z1 = W[0] * x1 + W[1] * x2, h1 = sig(z1);
          const z2 = W[2] * x1 + W[3] * x2, h2 = sig(z2);
          const zo = W[4] * h1 + W[5] * h2, o = sig(zo);
          const L = 0.5 * ((o - t) * (o - t));
          const dO = (o - t) * o * (1 - o);
          const d1 = dO * W[4] * h1 * (1 - h1), d2 = dO * W[5] * h2 * (1 - h2);
          const g = [d1 * x1, d1 * x2, d2 * x1, d2 * x2, dO * h1, dO * h2];
          const Wn = W.map((wv, k) => wv - rate * g[k]);
          losses.push(L);
          const vals = [x1, x2, t, z1, h1, z2, h2, zo, o, L, dO, d1, d2, Wn.map(R4).join(', ')];
          frame(0, `Pass ${pass}, sample (${x1}, ${x2}), target ${t}. Forward: h1 and h2 are the hidden values and o is the output. The loss ½(o − t)² for this sample is ${R4(L)}.`, vals, 9, band(3, 9, 'active'), W);
          frame(2, `Backward: δo = (o − t)·o·(1 − o) = ${R4(dO)}. δ (delta) is the error signal at a unit. Each hidden δ sends δo back through its output weight, then scales it by h(1 − h), the slope of the sigmoid.`, vals, 12, band(10, 12, 'swap'), W);
          frame(4, `Update: every weight moves by −(learning rate × gradient). The new weights are ${Wn.map(R4).join(', ')}.`, vals, 13, { '13,1': 'done' }, Wn);
          W = Wn;
        });
      }
      frame(5, `Done after ${epochs} passes over ${S.length} samples. Final weights: ${W.map(R4).join(', ')}.`, [], -1, {}, W);
      return { frames, result: { weights: W.map(R4), losses: losses.map(R4) } };
    },
    gen(r) {
      const n = 2 + Math.floor(r() * 2), parts = [];
      for (let i = 0; i < n; i++) {
        const x1 = Math.round((r() * 2 - 1) * 10) / 10, x2 = Math.round((r() * 2 - 1) * 10) / 10, t = r() < 0.5 ? 0 : 1;
        parts.push(`${x1} ${x2} ${t}`);
      }
      return {
        data: parts.join('; '),
        w0: Array.from({ length: 6 }, () => Math.round((r() * 2 - 1) * 100) / 100),
        lr: [Math.round((0.05 + r() * 0.95) * 100) / 100],
        epochs: 1 + Math.floor(r() * 3),
      };
    },
    tests: [
      { input: { data: '0 0 1', w0: [0, 0, 0, 0, 0, 0], lr: [1], epochs: 1 }, expect: { weights: [0, 0, 0, 0, 0.0625, 0.0625], losses: [0.125] } },
      { input: { data: '0 0 1', w0: [0.5, -0.4, 0.3, 0.8, -0.6, 0.7], lr: [0.5], epochs: 0 }, expect: { weights: [0.5, -0.4, 0.3, 0.8, -0.6, 0.7], losses: [] } },
      { input: { data: '', w0: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6], lr: [0.5], epochs: 4 }, expect: { weights: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6], losses: [] } },
    ],
  });

  /* ================= 5. ROC curve and AUC ================= */
  A.add({
    id: 'roc-auc', name: 'ROC curve and AUC', domain: 'swe', skill: 'swe.cloud_ai', view: 'table', family: 'Evaluation',
    summary: 'A classifier gives every item a score. Lower the threshold one step at a time, from the highest score down, and call every item at or above it positive. The true positive rate (TPR) is the share of real positives called positive. The false positive rate (FPR) is the share of real negatives wrongly called positive. Each step gives one point, (false positive rate, true positive rate), and the points trace the ROC curve. The AUC is the area under that curve. It equals the chance that a random positive item scores higher than a random negative one, with ties counting as one half.',
    complexity: [['Time', 'O(n log n) for the sort'], ['Space', 'O(n)'], ['Undefined when', 'there are no positive items or no negative items']],
    code: [
      'sort the items by score, highest first',
      'TP = 0; FP = 0; points = [(0, 0)]',
      'for each distinct score s, highest first:',
      '  add its items: a positive adds to TP, a negative adds to FP',
      '  record the point (FP / N, TP / P)',
      'AUC = sum over steps of (x_i − x_(i−1)) · (y_i + y_(i−1)) / 2',
      'done: AUC is the area under the points',
    ],
    inputs: [{ key: 'items', label: 'Items: "score label; ..." (label 1 = positive, 0 = negative)', type: 'text', default: '0.9 1; 0.8 0; 0.7 1; 0.6 0', max: 80 }],
    presets: [
      { label: 'Perfect ranking', values: { items: '0.9 1; 0.8 1; 0.3 0; 0.1 0' } },
      { label: 'Tied scores', values: { items: '0.5 1; 0.5 0; 0.2 1; 0.2 0' } },
      { label: 'Only one class (no curve)', values: { items: '0.3 1; 0.4 1' } },
    ],
    run({ items }) {
      const S = pairs(items, 'Items');
      S.forEach(([, y]) => { if (y !== 0 && y !== 1) throw new Error('Items: each label must be 0 (negative) or 1 (positive)'); });
      const P = S.filter(([, y]) => y === 1).length, N = S.length - P;
      const head = ['Score', 'Items added', 'TP', 'FP', 'TPR = TP/P', 'FPR = FP/N'];
      const frames = [];
      if (!P || !N) {
        frames.push({ line: 0, note: 'The ROC curve needs at least one positive and one negative item. Without both, a threshold gives no curve.', view: 'table', cols: head, rows: [], hl: {} });
        frames.push({ line: 6, note: 'Done: the AUC is undefined here, so the result is null and there are no points.', view: 'table', cols: head, rows: [], hl: {} });
        return { frames, result: { auc: null, points: [] } };
      }
      const sorted = S.slice().sort((a, b) => b[0] - a[0]);
      const groups = [];
      sorted.forEach(([s, y]) => {
        const last = groups[groups.length - 1];
        if (last && last.s === s) last.items.push(y); else groups.push({ s, items: [y] });
      });
      const points = [[0, 0]];
      const shown = [['—', '—', 0, 0, `0/${P}`, `0/${N}`]];
      let TP = 0, FP = 0;
      const snap = (line, note, hl) => frames.push({ line, note, view: 'table', cols: head, rows: shown.map((r) => r.slice()), hl: hl || {} });
      snap(0, 'Sort the items by score, highest first. The first point is (0, 0): nothing is counted as positive yet.');
      groups.forEach((g) => {
        let np = 0, nn = 0;
        g.items.forEach((y) => { if (y === 1) np++; else nn++; });
        snap(3, `Lower the threshold to ${g.s}. The ${np} positive and ${nn} negative item${np + nn === 1 ? '' : 's'} at this score are now called positive.`);
        TP += np; FP += nn;
        points.push([FP / N, TP / P]);
        shown.push([g.s, `${np} pos, ${nn} neg`, TP, FP, `${TP}/${P}`, `${FP}/${N}`]);
        snap(4, `The point is (FP/N, TP/P) = (${FP}/${N}, ${TP}/${P}). Tied items moved together, so they make one step.`, { [`${shown.length - 1},0`]: 'active' });
      });
      let auc = 0;
      for (let i = 1; i < points.length; i++) auc += (points[i][0] - points[i - 1][0]) * (points[i][1] + points[i - 1][1]) / 2;
      snap(5, `Add up the trapezoids between neighbouring points. Tied scores moved together, so they form one step.`);
      snap(6, `Done: AUC = ${R4(auc)}. This is the chance that a random positive item outscores a random negative one, with ties counted as half.`);
      return { frames, result: { auc: R4(auc), points: points.map(([x, y]) => [R4(x), R4(y)]) } };
    },
    gen(r) {
      const k = 3 + Math.floor(r() * 5), parts = [];
      for (let i = 0; i < k; i++) {
        const s = Math.floor(r() * 4) / 4;
        const y = r() < 0.5 ? 0 : 1;
        parts.push(`${s} ${y}`);
      }
      return { items: parts.join('; ') };
    },
    tests: [
      { input: { items: '0.9 1; 0.8 0; 0.7 1; 0.6 0' }, expect: { auc: 0.75, points: [[0, 0], [0, 0.5], [0.5, 0.5], [0.5, 1], [1, 1]] } },
      { input: { items: '0.5 1; 0.5 0' }, expect: { auc: 0.5, points: [[0, 0], [1, 1]] } },
      { input: { items: '' }, expect: { auc: null, points: [] } },
      { input: { items: '0.3 1; 0.2 1' }, expect: { auc: null, points: [] } },
    ],
  });

  /* ================= 6. Softmax and cross-entropy loss ================= */
  A.add({
    id: 'softmax-cross-entropy', name: 'Softmax and cross-entropy loss', domain: 'swe', skill: 'swe.cloud_ai', view: 'table', family: 'Neural networks',
    summary: 'Softmax turns a list of raw scores, called logits, into probabilities that add up to 1. Each score is exponentiated and divided by the total. First subtract the largest logit: the answer does not change, but exp can no longer overflow on large scores. Cross-entropy then measures the loss as −ln of the probability given to the true class. The gradient for each logit is simply p − y, which is why this pairing is so common.',
    complexity: [['Time', 'O(k) for k classes'], ['Space', 'O(k)'], ['Gradient', 'p − y for each logit (y is 1 for the true class, else 0)']],
    code: [
      'm = max(logits)',
      'shifted_i = logit_i − m   (all ≤ 0, so exp cannot overflow)',
      'e_i = exp(shifted_i);  S = sum of the e_i',
      'p_i = e_i / S',
      'loss = ln S − shifted_target   (this equals −ln p_target)',
      'grad_i = p_i − (1 if i is the target, else 0)',
      'done: probabilities, loss and gradient',
    ],
    inputs: [
      { key: 'logits', label: 'Logits (raw scores), separated by spaces', type: 'numbers', default: '2 1 0.1', min: 1, max: 6, lo: -1000, hi: 1000 },
      { key: 'target', label: 'True class (position, starting at 0)', type: 'int', default: '0', lo: 0, hi: 5 },
    ],
    presets: [
      { label: 'Equal scores', values: { logits: '0 0 0', target: '1' } },
      { label: 'Huge logits (stable with the shift)', values: { logits: '1000 999 998', target: '0' } },
      { label: 'Confident and wrong', values: { logits: '4 0 0', target: '1' } },
    ],
    run({ logits, target }) {
      const z = logits, k = z.length;
      if (target < 0 || target >= k) throw new Error('The true class must be a position in the logits list');
      const labs = ['logit z', 'shifted z − max', 'exp(shifted)', 'probability p', 'gradient p − y'];
      const cls = Array.from({ length: k }, (_, i) => `class ${i}`);
      const m = Math.max(...z);
      const sh = z.map((v) => v - m);
      const e = sh.map((v) => Math.exp(v));
      let S = 0;
      e.forEach((v) => { S += v; });
      const p = e.map((v) => v / S);
      const loss = Math.log(S) - sh[target];
      const grad = p.map((v, i) => v - (i === target ? 1 : 0));
      const frames = [];
      const table = (rowsArr, hl) => ({ view: 'table', cols: cls, rows: rowsArr.map((r) => r.map(R4)), rowLabels: labs.slice(0, rowsArr.length), corner: 'step', hl: hl || {} });
      frames.push(Object.assign({ line: 0, note: `The largest logit is ${m}, at class ${z.indexOf(m)}. Subtracting it first keeps every exponent at 0 or below.` }, table([z], { [`0,${z.indexOf(m)}`]: 'pivot' })));
      frames.push(Object.assign({ line: 1, note: 'Shift every logit by subtracting the maximum. The probabilities stay the same, but the numbers are now safe to exponentiate.' }, table([z, sh])));
      frames.push(Object.assign({ line: 2, note: `Exponentiate each shifted value. The largest shifted value gives exp(0) = 1, so every exp lies in (0, 1].` }, table([z, sh, e])));
      frames.push(Object.assign({ line: 2, note: `Add the exponentials: S = ${R4(S)}. This total is the denominator for every class.` }, table([z, sh, e])));
      for (let i = 0; i < k; i++) {
        const partial = p.map((v, j) => (j <= i ? v : '·'));
        frames.push(Object.assign({ line: 3, note: `Divide class ${i}'s exponential by S: ${R4(e[i])} ÷ ${R4(S)} = ${R4(p[i])}.` }, table([z, sh, e, partial], { [`3,${i}`]: 'write' })));
      }
      frames.push(Object.assign({ line: 4, note: `Loss = ln S − shifted target = ${R4(loss)}. The true class is marked. A low probability for it makes the loss large.` }, table([z, sh, e, p], { [`3,${target}`]: 'final' })));
      frames.push(Object.assign({ line: 5, note: 'Gradient = p − y. Each wrong class has a positive gradient, so descent pushes its logit down. The true class has a negative gradient, so descent pushes its logit up.' }, table([z, sh, e, p, grad], { [`4,${target}`]: 'final' })));
      frames.push(Object.assign({ line: 6, note: `Done: loss ${R4(loss)}, probabilities ${p.map(R4).join(', ')}.` }, table([z, sh, e, p, grad])));
      return { frames, result: { shifted: sh.map(R4), probs: p.map(R4), loss: R4(loss), grad: grad.map(R4) } };
    },
    gen(r) {
      const k = 2 + Math.floor(r() * 4), z = [];
      for (let i = 0; i < k; i++) z.push(Math.round((r() * 6 - 3) * 10) / 10);
      return { logits: z, target: Math.floor(r() * k) };
    },
    tests: [
      { input: { logits: [0, 0, 0], target: 1 }, expect: { shifted: [0, 0, 0], probs: [0.3333, 0.3333, 0.3333], loss: 1.0986, grad: [0.3333, -0.6667, 0.3333] } },
      { input: { logits: [1000, 1000], target: 0 }, expect: { shifted: [0, 0], probs: [0.5, 0.5], loss: 0.6931, grad: [-0.5, 0.5] } },
      { input: { logits: [5], target: 0 }, expect: { shifted: [0], probs: [1], loss: 0, grad: [0] } },
    ],
  });

  /* ================= 7. Embeddings and cosine similarity ================= */
  A.add({
    id: 'cosine-similarity', name: 'Embeddings and cosine similarity', domain: 'swe', skill: 'swe.cloud_ai', view: 'table', family: 'Language representations',
    summary: 'An embedding turns an item, such as a word or sentence, into a list of numbers. Cosine similarity compares two such lists by the angle between them rather than their lengths. It is the dot product divided by the product of the two lengths. The result runs from −1 (opposite directions) through 0 (unrelated, at right angles) to 1 (the same direction). Search and recommendation systems often use it to rank stored items against a query.',
    complexity: [['Time', 'O(d) for vectors of length d'], ['Space', 'O(1) extra for the running sums (the lab also lists every product)'], ['Undefined when', 'one vector is all zeros, because it has no direction']],
    code: [
      'dot = sum of a_i · b_i',
      'normA = √(sum of a_i²);  normB = √(sum of b_i²)',
      'if normA = 0 or normB = 0: the cosine is undefined (null)',
      'cosine = dot / (normA · normB)',
      'done: 1 = same direction, 0 = right angles, −1 = opposite',
    ],
    inputs: [
      { key: 'a', label: 'Vector a', type: 'numbers', default: '1 2 3', min: 1, max: 6, lo: -10, hi: 10 },
      { key: 'b', label: 'Vector b (same length)', type: 'numbers', default: '2 1 0', min: 1, max: 6, lo: -10, hi: 10 },
    ],
    presets: [
      { label: 'Same direction', values: { a: '1 2 3', b: '2 4 6' } },
      { label: 'Right angle (unrelated)', values: { a: '1 0', b: '0 1' } },
      { label: 'Opposite', values: { a: '1 1', b: '-1 -1' } },
    ],
    run({ a, b }) {
      if (a.length !== b.length) throw new Error('Both vectors need the same length');
      const n = a.length, frames = [];
      const cols = Array.from({ length: n }, (_, i) => `dim ${i + 1}`);
      const prod = a.map((x, i) => x * b[i]);
      const sqA = a.map((x) => x * x), sqB = b.map((x) => x * x);
      let dot = 0, sa = 0, sb = 0;
      prod.forEach((v) => { dot += v; });
      sqA.forEach((v) => { sa += v; });
      sqB.forEach((v) => { sb += v; });
      const na = Math.sqrt(sa), nb = Math.sqrt(sb);
      const cos = na === 0 || nb === 0 ? null : dot / (na * nb);
      const T = (rows, labels, hl, vars) => Object.assign({ view: 'table', cols, rows: rows.map((r) => r.map(R4)), rowLabels: labels, corner: 'vector', hl: hl || {} }, vars ? { vars } : {});
      frames.push(Object.assign({ line: -1, note: 'Two vectors of the same length. Each is a point in space, and cosine similarity compares their directions.' }, T([a, b], ['a', 'b'])));
      const partial = (arr, i) => arr.map((v, j) => (j <= i ? v : '·'));
      const labsAll = ['a', 'b', 'a × b', 'a²', 'b²'];
      let run = 0;
      for (let i = 0; i < n; i++) {
        run += prod[i];
        frames.push(Object.assign({ line: 0, note: `Entry ${i + 1}: ${a[i]} × ${b[i]} = ${R4(prod[i])}. Running dot product = ${R4(run)}. A positive product means a and b have the same sign in this dimension, so they agree there.` }, T([a, b, partial(prod, i)], labsAll.slice(0, 3), { [`2,${i}`]: 'compare' }, { dot: R4(run) })));
      }
      let ra = 0, rb = 0;
      for (let i = 0; i < n; i++) {
        ra += sqA[i]; rb += sqB[i];
        frames.push(Object.assign({ line: 1, note: `Entry ${i + 1}: squares ${R4(sqA[i])} and ${R4(sqB[i])}. Running sums of squares: ${R4(ra)} and ${R4(rb)}.` }, T([a, b, prod, partial(sqA, i), partial(sqB, i)], labsAll, { [`3,${i}`]: 'active', [`4,${i}`]: 'active' }, { sumA: R4(ra), sumB: R4(rb) })));
      }
      frames.push(Object.assign({ line: 1, note: 'The lengths are the square roots of those sums: normA and normB.' }, T([a, b, prod, sqA, sqB], labsAll, null, { normA: R4(na), normB: R4(nb) })));
      frames.push(Object.assign({ line: 2, note: cos === null ? 'One vector has length 0, so it has no direction. The cosine is undefined and the result is null.' : 'Both lengths are above 0, so the cosine is defined.' }, T([a, b, prod, sqA, sqB], labsAll)));
      frames.push(Object.assign({ line: 3, note: cos === null ? 'No cosine: a zero vector has no direction.' : `Cosine = dot ÷ (normA × normB) = ${R4(dot)} ÷ (${R4(na)} × ${R4(nb)}) = ${R4(cos)}.` }, T([a, b, prod, sqA, sqB], labsAll, null, { cosine: cos === null ? null : R4(cos) })));
      frames.push(Object.assign({ line: 4, note: 'Done. Values near 1 mean the items point the same way; values near 0 mean they are unrelated.' }, T([a, b, prod, sqA, sqB], labsAll)));
      return { frames, result: { dot: R4(dot), normA: R4(na), normB: R4(nb), cosine: cos === null ? null : R4(cos) } };
    },
    gen(r) {
      const n = 1 + Math.floor(r() * 4);
      return { a: H.ints(r, n, -3, 3), b: H.ints(r, n, -3, 3) };
    },
    tests: [
      { input: { a: [1, 0], b: [1, 1] }, expect: { dot: 1, normA: 1, normB: 1.4142, cosine: 0.7071 } },
      { input: { a: [3, 4], b: [6, 8] }, expect: { dot: 50, normA: 5, normB: 10, cosine: 1 } },
      { input: { a: [0, 0], b: [1, 2] }, expect: { dot: 0, normA: 0, normB: 2.2361, cosine: null } },
    ],
  });

  /* ================= 8. Byte-pair encoding tokenisation ================= */
  A.add({
    id: 'bpe-tokenize', name: 'Byte-pair encoding tokenisation', domain: 'swe', skill: 'swe.cloud_ai', view: 'table', family: 'Language representations',
    summary: 'Byte-pair encoding builds a small vocabulary from text. Start with single characters, and mark the end of each word with </w>. Then repeat: count every adjacent pair of symbols, weighted by how often its word appears, and merge the most frequent pair into one new symbol. Common pieces such as "low" become single tokens, and rare words stay split into several. Real tokenisers usually start from bytes. This lab starts from characters, uses lowercase letters only, and makes a fixed number of merges.',
    complexity: [['Time', 'O(merges × total symbols)'], ['Space', 'O(total symbols)'], ['Tie-break', 'equal counts: the pair that sorts first alphabetically is merged']],
    code: [
      'split each word into characters, and add </w> at its end',
      'repeat for the chosen number of merges:',
      '  count every adjacent pair of symbols, weighted by word count',
      '  pick the most frequent pair (ties: the alphabetically first pair)',
      '  replace every non-overlapping occurrence, left to right, with one symbol',
      'done: the merges in order, and the tokens of each word',
    ],
    inputs: [
      { key: 'text', label: 'Text (lowercase letters and spaces)', type: 'text', default: 'low lower newest widest', max: 40 },
      { key: 'merges', label: 'Number of merges', type: 'int', default: '6', lo: 0, hi: 12 },
    ],
    presets: [
      { label: 'Hand example: low low lower', values: { text: 'low low lower', merges: '3' } },
      { label: 'Merges run out early', values: { text: 'a', merges: '5' } },
      { label: 'No merges (characters only)', values: { text: 'hug', merges: '0' } },
    ],
    run({ text, merges }) {
      if (!/^[a-z ]*$/.test(text)) throw new Error('Text: use lowercase letters and spaces only');
      const END = '</w>';
      const order = [], freq = new Map();
      String(text).split(' ').filter((w) => w.length > 0).forEach((w) => {
        if (!freq.has(w)) { freq.set(w, 0); order.push(w); }
        freq.set(w, freq.get(w) + 1);
      });
      const words = order.map((w) => ({ w, c: freq.get(w), syms: [...w.split(''), END] }));
      const countPairs = () => {
        const m = new Map();
        words.forEach(({ c, syms }) => {
          for (let i = 0; i + 1 < syms.length; i++) {
            const key = JSON.stringify([syms[i], syms[i + 1]]);
            if (!m.has(key)) m.set(key, { a: syms[i], b: syms[i + 1], n: 0 });
            m.get(key).n += c;
          }
        });
        return [...m.values()].sort((p, q) => (p.a < q.a ? -1 : p.a > q.a ? 1 : p.b < q.b ? -1 : p.b > q.b ? 1 : 0));
      };
      const apply = (a, b) => {
        words.forEach((wd) => {
          const out = [];
          let i = 0;
          while (i < wd.syms.length) {
            if (i + 1 < wd.syms.length && wd.syms[i] === a && wd.syms[i + 1] === b) { out.push(a + b); i += 2; } else { out.push(wd.syms[i]); i += 1; }
          }
          wd.syms = out;
        });
      };
      const wordRows = () => words.map(({ w, c, syms }) => [w, c, syms.join(' ')]);
      const wordsView = (hl) => ({ view: 'table', cols: ['word', 'count', 'symbols'], rows: wordRows(), hl: hl || {} });
      const pairView = (list, best) => ({ view: 'table', title: 'Adjacent pair counts', cols: ['pair', 'count'], rows: list.map((p) => [`${p.a} + ${p.b}`, p.n]), hl: best >= 0 ? { [`${best},0`]: 'final' } : {} });
      const frames = [], merged = [];
      frames.push(Object.assign({ line: 0, note: order.length ? `Each word starts as single characters, with </w> marking its end. Counts are how many times each word appears.` : 'There are no words, so there are no symbols to merge.' }, wordsView()));
      for (let step = 1; step <= merges; step++) {
        const list = countPairs();
        if (!list.length) {
          frames.push(Object.assign({ line: 5, note: `Merge ${step}: no adjacent pairs are left, so we stop early.` }, wordsView()));
          break;
        }
        let bi = 0;
        list.forEach((p, i) => { if (p.n > list[bi].n) bi = i; });
        const best = list[bi];
        frames.push(Object.assign({ line: 2, note: `Merge ${step}: count every adjacent pair, weighted by word count. ${list.length} different pairs found.` }, wordsView(), { also: [pairView(list, -1)] }));
        frames.push(Object.assign({ line: 3, note: `The most frequent pair is ${best.a} + ${best.b} (count ${best.n}). If two pairs tie, the one that sorts first as plain text wins (for lowercase letters, that is alphabetical order).` }, wordsView(), { also: [pairView(list, bi)] }));
        apply(best.a, best.b);
        merged.push([best.a, best.b]);
        frames.push(Object.assign({ line: 4, note: `Replace each ${best.a} + ${best.b} with the new symbol "${best.a + best.b}". Words now use it wherever the pair sat side by side.` }, wordsView()));
      }
      frames.push(Object.assign({ line: 5, note: `Done: ${merged.length} merges. Each word is now split into the tokens shown in its symbols column.` }, wordsView()));
      return { frames, result: { merges: merged, tokens: words.map(({ w, syms }) => [w, syms.slice()]) } };
    },
    gen(r) {
      const k = 1 + Math.floor(r() * 3), ws = [];
      for (let i = 0; i < k; i++) {
        const len = 1 + Math.floor(r() * 4);
        let w = '';
        for (let j = 0; j < len; j++) w += 'abc'[Math.floor(r() * 3)];
        ws.push(w);
      }
      return { text: ws.join(' '), merges: Math.floor(r() * 7) };
    },
    tests: [
      { input: { text: 'low low lower', merges: 3 }, expect: { merges: [['l', 'o'], ['lo', 'w'], ['low', '</w>']], tokens: [['low', ['low</w>']], ['lower', ['low', 'e', 'r', '</w>']]] } },
      { input: { text: 'a', merges: 5 }, expect: { merges: [['a', '</w>']], tokens: [['a', ['a</w>']]] } },
      { input: { text: '', merges: 4 }, expect: { merges: [], tokens: [] } },
      { input: { text: 'hug', merges: 0 }, expect: { merges: [], tokens: [['hug', ['h', 'u', 'g', '</w>']]] } },
    ],
  });

  /* ================= 9. Scaled dot-product attention ================= */
  A.add({
    id: 'self-attention', name: 'Scaled dot-product attention', domain: 'swe', skill: 'swe.cloud_ai', view: 'table', family: 'Language representations',
    summary: 'Attention lets each token look at every token, itself included, and blend their values. Each token has a query (what it looks for), a key (what it offers to be matched against) and a value (what it passes on). The weights depend on how well a token’s query matches each key. For each query row, take the dot product with every key row, divide by √d (the vector width) so the scores do not grow as the vectors get wider, and turn each row of scores into weights with softmax. The output row is the weighted sum of the value rows. Every row is computed in the same way, so the rows do not depend on one another. This lab takes the query, key and value matrices as given. A real model computes them from token embeddings using learned weight matrices.',
    complexity: [['Time', 'O(n² · d + n² · d_v) for n tokens'], ['Space', 'O(n²) for the score and weight matrices'], ['Scaling', 'dividing by √d keeps large dot products from pushing the softmax to a near one-hot choice']],
    code: [
      'for each query row q_i:',
      '  score_ij = (q_i · k_j) / √d for every key row k_j',
      '  weights_i = softmax(score_i)   (subtract the row maximum first)',
      '  output_i = sum over j of weights_ij · v_j',
      'done: the output rows are the attention results',
    ],
    inputs: [
      { key: 'q', label: 'Queries: rows separated by ";" (one row per token)', type: 'text', default: '1 0; 0 1; 1 1', max: 60 },
      { key: 'k', label: 'Keys: same shape as queries', type: 'text', default: '1 0; 0 1; 1 1', max: 60 },
      { key: 'v', label: 'Values: one row per token', type: 'text', default: '1 2; 3 4; 5 6', max: 60 },
    ],
    presets: [
      { label: 'Equal scores (uniform weights)', values: { q: '0 0; 0 0', k: '0 0; 0 0', v: '1 2; 3 4' } },
      { label: 'One token only', values: { q: '1 2', k: '3 4', v: '5 6' } },
      { label: 'Queries match their own keys', values: { q: '1 0; 0 1', k: '1 0; 0 1', v: '1 2; 3 4' } },
    ],
    run({ q, k, v }) {
      const Q = matrix(q, 'Queries'), K = matrix(k, 'Keys'), V = matrix(v, 'Values');
      const n = Q.length;
      if (K.length !== n || V.length !== n) throw new Error('Queries, keys and values need the same number of rows');
      const d = n ? Q[0].length : 0, dv = n ? V[0].length : 0;
      if (n && K[0].length !== d) throw new Error('Queries and keys need the same width');
      const sc = Math.sqrt(d);
      const S = Q.map((qi) => K.map((kj) => { let dot = 0; for (let t = 0; t < d; t++) dot += qi[t] * kj[t]; return dot / sc; }));
      const Wt = S.map((row) => {
        const m = Math.max(...row), e = row.map((x) => Math.exp(x - m));
        let s = 0;
        e.forEach((x) => { s += x; });
        return e.map((x) => x / s);
      });
      const O = Wt.map((wr) => {
        const out = [];
        for (let c = 0; c < dv; c++) { let acc = 0; for (let j = 0; j < n; j++) acc += wr[j] * V[j][c]; out.push(acc); }
        return out;
      });
      const keyCols = Array.from({ length: n }, (_, j) => `key ${j + 1}`);
      const outCols = Array.from({ length: dv }, (_, c) => `value dim ${c + 1}`);
      const qLabs = Array.from({ length: n }, (_, i) => `query ${i + 1}`);
      const frames = [];
      frames.push({ line: 0, note: n ? `There are ${n} tokens. Each query row is compared with every key row.` : 'There are no tokens, so there is no attention to compute.', view: 'table', cols: keyCols, rows: [], hl: {} });
      for (let i = 0; i < n; i++) {
        const hlRow = (r, kind) => { const o = {}; for (let j = 0; j < n; j++) o[`${r},${j}`] = kind; return o; };
        frames.push({ line: 1, note: `Query ${i + 1} scores every key: dot product, then divided by √${d} = ${R4(sc)}.`, view: 'table', cols: keyCols, rows: S.slice(0, i + 1).map((r) => r.map(R4)), rowLabels: qLabs.slice(0, i + 1), corner: 'scores', hl: hlRow(i, 'compare') });
        frames.push({ line: 2, note: `Softmax over row ${i + 1}: subtract its maximum, exponentiate and divide by the total. The weights add up to 1.`, view: 'table', cols: keyCols, rows: Wt.slice(0, i + 1).map((r) => r.map(R4)), rowLabels: qLabs.slice(0, i + 1), corner: 'weights', hl: hlRow(i, 'active') });
        frames.push({ line: 3, note: `Output ${i + 1} is the weighted sum of the value rows, using row ${i + 1} of the weights.`, view: 'table', cols: outCols, rows: O.slice(0, i + 1).map((r) => r.map(R4)), rowLabels: qLabs.slice(0, i + 1), corner: 'output', hl: Object.fromEntries(Array.from({ length: dv }, (_, c) => [`${i},${c}`, 'done'])) });
      }
      frames.push({ line: 4, note: n ? 'Done: every output row blends the value rows, guided by how well its query matched each key.' : 'Done: nothing to compute.', view: 'table', cols: outCols, rows: O.map((r) => r.map(R4)), rowLabels: qLabs, corner: 'output', hl: {} });
      return { frames, result: { scores: S.map((r) => r.map(R4)), weights: Wt.map((r) => r.map(R4)), output: O.map((r) => r.map(R4)) } };
    },
    gen(r) {
      const n = 1 + Math.floor(r() * 3), d = 1 + Math.floor(r() * 3), dv = 1 + Math.floor(r() * 2);
      const mat = (rows, cols) => Array.from({ length: rows }, () => H.ints(r, cols, -2, 2).join(' ')).join('; ');
      return { q: mat(n, d), k: mat(n, d), v: mat(n, dv) };
    },
    tests: [
      { input: { q: '0 0; 0 0', k: '0 0; 0 0', v: '1 2; 3 4' }, expect: { scores: [[0, 0], [0, 0]], weights: [[0.5, 0.5], [0.5, 0.5]], output: [[2, 3], [2, 3]] } },
      { input: { q: '5 5', k: '1 1', v: '7 8' }, expect: { scores: [[7.0711]], weights: [[1]], output: [[7, 8]] } },
      { input: { q: '', k: '', v: '' }, expect: { scores: [], weights: [], output: [] } },
    ],
  });

  /* ================= 10. Feature scaling ================= */
  A.add({
    id: 'feature-scaling', name: 'Feature scaling: min-max and z-score', domain: 'swe', skill: 'swe.cloud_ai', view: 'table', family: 'Data preparation',
    summary: 'Features measured on very different scales, such as metres and dollars, can let the feature with the largest numbers dominate models that use distances or gradients. Min-max scaling maps the smallest value to 0 and the largest to 1. Z-score scaling centres the values on their mean and divides by the population standard deviation, so the scaled list has mean 0 and spread 1. Fit the scaling on the training data only, then reuse the same numbers on new data.',
    complexity: [['Time', 'O(n)'], ['Space', 'O(n)'], ['Constant column', 'both methods give 0 instead of dividing by zero']],
    code: [
      'mn = min(x), mx = max(x)',
      'minmax_i = (x_i − mn) / (mx − mn)   (all 0 if mx = mn)',
      'mean = sum(x) / n;  sd = √( sum((x_i − mean)²) / n )',
      'zscore_i = (x_i − mean) / sd   (all 0 if sd = 0)',
      'done: both scaled lists',
    ],
    inputs: [{ key: 'values', label: 'Values, separated by spaces', type: 'numbers', default: '1 2 3 4 10', min: 0, max: 10, lo: -100, hi: 100 }],
    presets: [
      { label: 'Classic: 1 2 3', values: { values: '1 2 3' } },
      { label: 'Constant column', values: { values: '5 5 5' } },
      { label: 'One outlier among small values', values: { values: '1 2 2 3 40' } },
    ],
    run({ values }) {
      const x = values, n = x.length, frames = [];
      const cols = Array.from({ length: n }, (_, i) => `item ${i + 1}`);
      if (!n) {
        frames.push({ line: 0, note: 'There are no values, so there is nothing to scale.', view: 'table', cols, rows: [], hl: {} });
        frames.push({ line: 4, note: 'Done: the empty list scales to an empty list.', view: 'table', cols, rows: [], hl: {} });
        return { frames, result: { minmax: [], zscore: [], mean: null, sd: null } };
      }
      const mn = Math.min(...x), mx = Math.max(...x);
      const minmax = x.map((v) => (mx === mn ? 0 : (v - mn) / (mx - mn)));
      let s = 0;
      x.forEach((v) => { s += v; });
      const mean = s / n;
      let q = 0;
      x.forEach((v) => { q += (v - mean) * (v - mean); });
      const sd = Math.sqrt(q / n);
      const zscore = x.map((v) => (sd === 0 ? 0 : (v - mean) / sd));
      const rowsUpTo = (lvl) => [x, minmax, zscore].slice(0, lvl).map((r) => r.map(R4));
      const labs = ['raw x', 'min-max', 'z-score'];
      frames.push({ line: 0, note: `Smallest value ${mn}, largest value ${mx}. These two numbers set the min-max scale.`, view: 'table', cols, rows: rowsUpTo(1), rowLabels: labs.slice(0, 1), corner: 'row', vars: { min: mn, max: mx }, hl: {} });
      frames.push({ line: 1, note: mx === mn ? 'All values are equal, so the range is 0. Scaled values are set to 0 to avoid dividing by zero.' : 'min-max: each value minus the minimum, divided by the range. The smallest becomes 0 and the largest becomes 1.', view: 'table', cols, rows: rowsUpTo(2), rowLabels: labs.slice(0, 2), corner: 'row', vars: { range: mx - mn }, hl: {} });
      frames.push({ line: 2, note: `Mean = sum ÷ n = ${R4(mean)}. Every value will be measured against this centre.`, view: 'table', cols, rows: rowsUpTo(2), rowLabels: labs.slice(0, 2), corner: 'row', vars: { mean: R4(mean) }, hl: {} });
      frames.push({ line: 2, note: `Standard deviation with population rule (divide by n, not n − 1) = ${R4(sd)}.`, view: 'table', cols, rows: rowsUpTo(2), rowLabels: labs.slice(0, 2), corner: 'row', vars: { mean: R4(mean), sd: R4(sd) }, hl: {} });
      for (let i = 0; i < n; i++) {
        const zPart = zscore.map((v, j) => (j <= i ? v : '·'));
        frames.push({ line: 3, note: sd === 0 ? `Item ${i + 1}: the spread is 0, so its z-score is set to 0.` : `Item ${i + 1}: (${x[i]} − ${R4(mean)}) ÷ ${R4(sd)} = ${R4(zscore[i])}. Positive means above the mean.`, view: 'table', cols, rows: [x, minmax, zPart].map((r) => r.map(R4)), rowLabels: labs, corner: 'row', hl: { [`2,${i}`]: 'write' } });
      }
      frames.push({ line: 4, note: 'Done. Both scaled lists are ready for a model. Remember to reuse the same min, max, mean and sd on new data.', view: 'table', cols, rows: rowsUpTo(3), rowLabels: labs, corner: 'row', hl: {} });
      return { frames, result: { minmax: minmax.map(R4), zscore: zscore.map(R4), mean: R4(mean), sd: R4(sd) } };
    },
    gen(r) { return { values: H.ints(r, 1 + Math.floor(r() * 8), -5, 5) }; },
    tests: [
      { input: { values: [1, 2, 3] }, expect: { minmax: [0, 0.5, 1], zscore: [-1.2247, 0, 1.2247], mean: 2, sd: 0.8165 } },
      { input: { values: [5, 5] }, expect: { minmax: [0, 0], zscore: [0, 0], mean: 5, sd: 0 } },
      { input: { values: [] }, expect: { minmax: [], zscore: [], mean: null, sd: null } },
      { input: { values: [0, 10] }, expect: { minmax: [0, 1], zscore: [-1, 1], mean: 5, sd: 5 } },
    ],
  });

  /* ================= 11. L2 regularisation in gradient descent ================= */
  A.add({
    id: 'l2-regularization', name: 'L2 regularisation in gradient descent', domain: 'swe', skill: 'swe.cloud_ai', view: 'table', family: 'Model training',
    summary: 'A model that fits its training data too closely learns the noise as well as the signal. L2 regularisation adds a penalty of (λ/2)·w² to the loss, so large weights cost something. At every step gradient descent therefore pulls the weight a little toward zero. The bias b is not penalised. The model here is a straight line, y ≈ w·x + b, trained on half the mean squared error plus the penalty.',
    complexity: [['Time per epoch', 'O(n) for n samples'], ['Extra space', 'O(1)'], ['Effect', 'larger λ gives smaller weights (shrinkage)']],
    code: [
      'for each epoch:',
      '  pred_i = w·x_i + b;  err_i = pred_i − y_i',
      '  loss = Σ err_i² / (2n) + (λ/2)·w²',
      '  gw = Σ(err_i · x_i) / n + λ·w;  gb = Σ err_i / n',
      '  w = w − lr · gw;  b = b − lr · gb   (both use the old values)',
      'done: w and b after the epochs',
    ],
    inputs: [
      { key: 'data', label: 'Samples: "x y; x y" (real numbers)', type: 'text', default: '1 2; 2 4; 3 6', max: 80 },
      { key: 'init', label: 'Starting w and b', type: 'numbers', default: '0 0', min: 2, max: 2, lo: -3, hi: 3 },
      { key: 'lam', label: 'Penalty strength λ', type: 'numbers', default: '1', min: 1, max: 1, lo: 0, hi: 5 },
      { key: 'lr', label: 'Learning rate', type: 'numbers', default: '0.1', min: 1, max: 1, lo: 0.01, hi: 2 },
      { key: 'epochs', label: 'Epochs', type: 'int', default: '8', lo: 0, hi: 40 },
    ],
    presets: [
      { label: 'No penalty (λ = 0)', values: { lam: '0', epochs: '20' } },
      { label: 'Strong penalty pulls w toward 0', values: { lam: '3', epochs: '20' } },
      { label: 'Starts with a big weight', values: { init: '3 0', epochs: '12' } },
    ],
    run({ data, init, lam, lr, epochs }) {
      const S = pairs(data, 'Samples');
      const n = S.length, lamb = lam[0], rate = lr[0], frames = [], losses = [];
      let w = init[0], b = init[1];
      const T = (wc, bc, hl) => ({
        view: 'table',
        cols: ['x', 'y', 'prediction w·x + b', 'error = pred − y'],
        rows: S.map(([x, y]) => { const pr = wc * x + bc; return [x, y, R4(pr), R4(pr - y)]; }),
        rowLabels: S.map((_, i) => `sample ${i + 1}`),
        corner: 'sample',
        hl: hl || {},
        also: [{ view: 'table', title: 'Parameters', cols: ['w', 'b', 'λ'], rows: [[R4(wc), R4(bc), R4(lamb)]] }],
      });
      if (!n) {
        frames.push({ line: -1, note: 'There are no samples, so nothing is trained. w and b stay as they started.', view: 'table', cols: ['x', 'y', 'prediction', 'error'], rows: [], hl: {} });
        frames.push({ line: 5, note: `Done: w = ${R4(w)}, b = ${R4(b)}, unchanged.`, view: 'table', cols: ['x', 'y', 'prediction', 'error'], rows: [], hl: {} });
        return { frames, result: { w: R4(w), b: R4(b), losses: [] } };
      }
      frames.push(Object.assign({ line: -1, note: `Start with w = ${R4(w)}, b = ${R4(b)} and λ = ${R4(lamb)}. The penalty is added to the loss, and it shrinks w at every step.` }, T(w, b)));
      for (let e = 1; e <= epochs; e++) {
        frames.push(Object.assign({ line: 1, note: `Epoch ${e}: predictions and errors with the current w and b.` }, T(w, b)));
        let sq = 0;
        S.forEach(([x, y]) => { const pr = w * x + b; const err = pr - y; sq += err * err; });
        const L = sq / (2 * n) + (lamb / 2) * w * w;
        losses.push(L);
        frames.push(Object.assign({ line: 2, note: `Loss ${R4(L)} = data part plus penalty (λ/2)·w². The penalty grows with w, so it fights large weights.` }, T(w, b)));
        let gd = 0, gbs = 0;
        S.forEach(([x, y]) => { const pr = w * x + b; const err = pr - y; gd += err * x; gbs += err; });
        const gw = gd / n + lamb * w, gbv = gbs / n;
        frames.push(Object.assign({ line: 3, note: `Gradient: gw = ${R4(gw)} (the penalty adds λ·w = ${R4(lamb * w)}), gb = ${R4(gbv)}. The bias has no penalty.` }, T(w, b)));
        w = w - rate * gw;
        b = b - rate * gbv;
        frames.push(Object.assign({ line: 4, note: `Update: w = ${R4(w)}, b = ${R4(b)}.` }, T(w, b)));
      }
      frames.push(Object.assign({ line: 5, note: `Done after ${epochs} epochs: w = ${R4(w)}, b = ${R4(b)}.` }, T(w, b)));
      return { frames, result: { w: R4(w), b: R4(b), losses: losses.map(R4) } };
    },
    gen(r) {
      const n = 2 + Math.floor(r() * 3), parts = [];
      for (let i = 0; i < n; i++) {
        const x = Math.round((r() * 4 - 2) * 10) / 10, y = Math.round((r() * 4 - 2) * 10) / 10;
        parts.push(`${x} ${y}`);
      }
      return {
        data: parts.join('; '),
        init: [Math.round((r() * 2 - 1) * 100) / 100, Math.round((r() * 2 - 1) * 100) / 100],
        lam: [Math.round(r() * 200) / 100],
        lr: [Math.round((0.02 + r() * 0.18) * 100) / 100],
        epochs: 1 + Math.floor(r() * 5),
      };
    },
    tests: [
      { input: { data: '1 2; 2 4', init: [0, 0], lam: [0], lr: [1], epochs: 1 }, expect: { w: 5, b: 3, losses: [5] } },
      { input: { data: '1 2; 2 4', init: [1, 0], lam: [0.5], lr: [0.1], epochs: 1 }, expect: { w: 1.2, b: 0.15, losses: [1.5] } },
      { input: { data: '', init: [0.4, -0.1], lam: [1], lr: [0.1], epochs: 2 }, expect: { w: 0.4, b: -0.1, losses: [] } },
      { input: { data: '1 2', init: [1, 0], lam: [0.5], lr: [0.1], epochs: 0 }, expect: { w: 1, b: 0, losses: [] } },
    ],
  });
})();

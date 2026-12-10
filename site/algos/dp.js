/* Algorithm Lab, group "dp": dynamic programming. Contract: docs/ALGO_BRIEF.md.
   Spec: docs/algo_specs/dp.md. Every entry keeps the id, skill and view from docs/algo_catalogue.json. */
(function () {
  'use strict';
  const A = (typeof window !== 'undefined' ? window : globalThis).NXALGO;
  const { H } = A;

  /* ---------- array view: Fibonacci by tabulation ---------- */
  A.add({
    id: 'fibonacci-dp', name: 'Fibonacci: tabulation (bottom-up)', domain: 'dsa', skill: 'dsa.paradigms', view: 'array', family: 'Dynamic programming',
    summary: 'Dynamic programming solves a problem by reusing answers to smaller versions of it. Fibonacci numbers show the idea: F(n) = F(n-1) + F(n-2). The plain recursion recomputes the same values again and again. Tabulation fills a row from the bottom up, so each value is computed once and then read from the row. This lab shows only that bottom-up form; a top-down version with a memo table (memoisation) reaches the same values.',
    complexity: [['Time, tabulation', 'O(n)'], ['Time, naive recursion', 'O(2^n) calls (a loose bound; the real count grows about 1.618^n)'], ['Extra space, tabulation', 'O(n)']],
    code: ['dp[0] = 0; dp[1] = 1', 'for i from 2 to n:', '  dp[i] = dp[i-1] + dp[i-2]', 'done: dp[n] is F(n)'],
    inputs: [{ key: 'n', label: 'n (F(0) = 0, F(1) = 1)', type: 'int', default: '12', lo: 0, hi: 40 }],
    presets: [{ label: 'n = 1 (base case)', values: { n: '1' } }, { label: 'n = 30', values: { n: '30' } }],
    run({ n }) {
      const dp = [0, 1].slice(0, Math.max(2, n + 1)), frames = [];
      const row = (hl, ptr) => [{ cells: dp.slice(), hl: hl || {}, ptr: ptr || {} }];
      frames.push({ line: 0, note: 'The first two values are fixed: F(0) = 0 and F(1) = 1. Everything else is built from them.', rows: row({ 0: 'done', 1: 'done' }) });
      for (let i = 2; i <= n; i++) {
        dp[i] = dp[i - 1] + dp[i - 2];
        frames.push({ line: 2, note: `F(${i}) reads the two cells to its left: ${dp[i - 2]} + ${dp[i - 1]} = ${dp[i]}.`, rows: row({ [i]: 'write', [i - 1]: 'compare', [i - 2]: 'compare' }, { i }) });
      }
      frames.push({ line: 3, note: `Done. F(${n}) = ${dp[n]}, and each value was computed exactly once.`, rows: row(Object.fromEntries(dp.map((_, k) => [k, 'done'])) , { n }) });
      return { frames, result: dp[n] };
    },
    gen(r) { return { n: Math.floor(r() * 21) }; },
    tests: [{ input: { n: 0 }, expect: 0 }, { input: { n: 1 }, expect: 1 }, { input: { n: 10 }, expect: 55 }, { input: { n: 2 }, expect: 1 }],
  });

  /* ---------- array view: coin change, fewest coins ---------- */
  A.add({
    id: 'coin-change-min', name: 'Coin change: fewest coins', domain: 'dsa', skill: 'dsa.paradigms', view: 'array', family: 'Dynamic programming',
    summary: 'Make an amount using the fewest coins, when you may use each coin type as many times as you like. Let best[x] be the fewest coins that make x. To make x, try each coin c that fits: best[x - c] + 1 is a candidate. Keep the smallest. The traceback then reads off which coin was chosen at each step.',
    complexity: [['Time', 'O(amount × number of coins)'], ['Extra space', 'O(amount)'], ['Greedy works?', 'not in general: coins 1, 3, 4 and amount 6 break largest-first']],
    code: ['best[0] = 0; best[x] = infinity for x > 0', 'for x from 1 to amount:', '  for each coin c (in the given order):', '    if c <= x and best[x-c] + 1 < best[x]: best[x] = best[x-c] + 1; pick[x] = c', 'traceback from amount: take pick[x], subtract it, repeat', 'done: best[amount] is the fewest coins, or no answer'],
    inputs: [{ key: 'coins', label: 'Coin values', type: 'numbers', default: '1 3 4', max: 6, min: 0, lo: 1, hi: 50, int: true }, { key: 'amount', label: 'Amount', type: 'int', default: '6', lo: 0, hi: 60 }],
    presets: [{ label: 'Greedy fails (1, 3, 4)', values: { coins: '1 3 4', amount: '6' } }, { label: 'No answer (only 2s)', values: { coins: '2', amount: '5' } }],
    run({ coins, amount }) {
      const cw = (k) => (k === 1 ? 'coin' : 'coins');
      const INF = Infinity, best = Array(amount + 1).fill(INF), pick = Array(amount + 1).fill(null), frames = [];
      const cellsOf = () => best.map((v) => (v === INF ? '∞' : v));
      const row = (hl, ptr) => [{ label: 'fewest coins', cells: cellsOf(), hl: hl || {}, ptr: ptr || {} }];
      best[0] = 0;
      frames.push({ line: 0, note: 'Making 0 needs 0 coins. Every other amount starts as "impossible" (∞).', rows: row({ 0: 'done' }) });
      for (let x = 1; x <= amount; x++) {
        for (const c of coins) {
          if (c <= x && best[x - c] !== INF && best[x - c] + 1 < best[x]) {
            best[x] = best[x - c] + 1; pick[x] = c;
            frames.push({ line: 3, note: `Coin ${c} fits ${x}: ${x - c} needs ${best[x - c]} ${cw(best[x - c])}, so ${x} can be made with ${best[x]} ${cw(best[x])}. Keep it.`, rows: row({ [x]: 'write', [x - c]: 'compare' }, { x }) });
          } else if (c <= x) {
            frames.push({ line: 3, note: `Coin ${c} for ${x}: ${best[x - c] === INF ? `${x - c} is impossible` : `${best[x - c] + 1} ${cw(best[x - c] + 1)}`}, which is not better. Skip it.`, rows: row({ [x]: 'compare', [x - c]: 'compare' }, { x }) });
          }
        }
        if (best[x] === INF) frames.push({ line: 3, note: `No coin combination makes ${x}. It stays ∞.`, rows: row({ [x]: 'miss' }, { x }) });
      }
      if (best[amount] === INF) {
        frames.push({ line: 5, note: `Amount ${amount} cannot be made from these coins, so the answer is "no answer".`, rows: row({ [amount]: 'miss' }, { amount }) });
        return { frames, result: null };
      }
      const used = [];
      let x = amount;
      while (x > 0) {
        const c = pick[x]; used.push(c);
        frames.push({ line: 4, note: `Traceback: ${x} was reached by adding coin ${c}, so take that coin and step back to ${x - c}.`, rows: row({ [x]: 'path', [x - c]: 'current' }, { x }) });
        x -= c;
      }
      frames.push({ line: 5, note: `Done. Coins used: ${used.join(' + ')} = ${amount}, which is ${best[amount]} ${cw(best[amount])}.`, rows: row({ [amount]: 'final' }, { amount }) });
      return { frames, result: { count: best[amount], coins: used } };
    },
    gen(r) { return { coins: H.ints(r, 1 + Math.floor(r() * 4), 1, 9), amount: Math.floor(r() * 16) }; },
    tests: [{ input: { coins: [1, 2, 5], amount: 11 }, expect: { count: 3, coins: [1, 5, 5] } }, { input: { coins: [2], amount: 3 }, expect: null }, { input: { coins: [1, 3, 4], amount: 6 }, expect: { count: 2, coins: [3, 3] } }, { input: { coins: [3], amount: 0 }, expect: { count: 0, coins: [] } }],
  });

  /* ---------- array view: coin change, number of ways ---------- */
  A.add({
    id: 'coin-change-ways', name: 'Coin change: number of ways', domain: 'dsa', skill: 'dsa.paradigms', view: 'array', family: 'Dynamic programming',
    summary: 'Count the ways to make an amount from coins, where order does not matter: 2 + 1 and 1 + 2 count once. Let ways[x] be the count for amount x. Process one coin type at a time, and for each coin add ways[x - c] into ways[x], going upward so the same coin can be reused. Because the coins form the outer loop, each collection is counted once in one fixed coin order, never once per ordering. A value listed twice counts as one coin type.',
    complexity: [['Time', 'O(number of coins × amount)'], ['Extra space', 'O(amount)']],
    code: ['ways[0] = 1; ways[x] = 0 for x > 0', 'for each distinct coin c (in the given order):', '  for x from c to amount (upward):', '    ways[x] = ways[x] + ways[x-c]', 'done: ways[amount] is the number of ways'],
    inputs: [{ key: 'coins', label: 'Coin values', type: 'numbers', default: '1 2 5', max: 6, min: 0, lo: 1, hi: 50, int: true }, { key: 'amount', label: 'Amount', type: 'int', default: '5', lo: 0, hi: 60 }],
    presets: [{ label: 'Classic (1, 2, 5)', values: { coins: '1 2 5', amount: '5' } }, { label: 'No way (only 2s, amount 3)', values: { coins: '2', amount: '3' } }],
    run({ coins: rawCoins, amount }) {
      const coins = [...new Set(rawCoins)]; // a coin value is one denomination: '1 1' still means a single kind of coin
      const ways = Array(amount + 1).fill(0), frames = [];
      ways[0] = 1;
      const row = (hl, ptr) => [{ label: 'ways', cells: ways.slice(), hl: hl || {}, ptr: ptr || {} }];
      frames.push({ line: 0, note: 'There is exactly one way to make 0: use no coins. All other amounts start at 0.', rows: row({ 0: 'done' }) });
      for (const c of coins) {
        frames.push({ line: 1, note: `Add coin ${c}. Each amount x gains ways[x - ${c}], the ways to make the rest after one ${c}. Those rest-ways may already use ${c}, which is how one coin can repeat.`, rows: row({}) });
        for (let x = c; x <= amount; x++) {
          ways[x] += ways[x - c];
          frames.push({ line: 3, note: `ways[${x}] += ways[${x - c}]: ${ways[x] - ways[x - c]} + ${ways[x - c]} = ${ways[x]}.`, rows: row({ [x]: 'write', [x - c]: 'compare' }, { x }) });
        }
      }
      frames.push({ line: 4, note: `Done. There are ${ways[amount]} ways to make ${amount}, not counting order.`, rows: row({ [amount]: 'final' }, { amount }) });
      return { frames, result: ways[amount] };
    },
    gen(r) { return { coins: H.ints(r, 1 + Math.floor(r() * 4), 1, 6), amount: Math.floor(r() * 16) }; },
    tests: [{ input: { coins: [1, 2, 5], amount: 5 }, expect: 4 }, { input: { coins: [2], amount: 3 }, expect: 0 }, { input: { coins: [3], amount: 0 }, expect: 1 }, { input: { coins: [1, 3, 4], amount: 6 }, expect: 4 }],
  });

  /* ---------- table view: 0/1 knapsack ---------- */
  A.add({
    id: 'knapsack-01', name: '0/1 knapsack', domain: 'dsa', skill: 'dsa.paradigms', view: 'table', family: 'Dynamic programming',
    summary: 'Choose items to carry in a bag with a weight limit, so the total value is as large as possible. Each item is taken whole or left out (0/1). Cell [i][w] holds the best value using only the first i items with capacity w. For each item, either skip it (the cell above) or take it (its value plus the best for the capacity left over), and keep the better. Trace back from the corner to find the chosen items.',
    complexity: [['Time', 'O(n × W)'], ['Extra space', 'O(n × W) table, or O(W) with one row'], ['Note', 'pseudo-polynomial: W is a number, not the length of its input']],
    code: ['dp[0][w] = 0 for all w; dp[i][0] = 0 for all i', 'for item i (1..n), capacity w (0..W):', '  dp[i][w] = dp[i-1][w]   (skip item i)', '  if weight[i] <= w: dp[i][w] = max(dp[i][w], dp[i-1][w - weight[i]] + value[i])', 'traceback from dp[n][W]: if dp[i][w] differs from dp[i-1][w], item i was taken', 'done: dp[n][W] is the best value'],
    inputs: [{ key: 'weights', label: 'Item weights', type: 'numbers', default: '1 3 4 5', max: 6, min: 0, lo: 1, hi: 9, int: true }, { key: 'values', label: 'Item values (same order)', type: 'numbers', default: '1 4 5 7', max: 6, min: 0, lo: 0, hi: 20, int: true }, { key: 'cap', label: 'Capacity W', type: 'int', default: '7', lo: 0, hi: 15 }],
    presets: [{ label: 'Classic (cap 7)', values: { weights: '1 3 4 5', values: '1 4 5 7', cap: '7' } }, { label: 'Nothing fits', values: { weights: '5', values: '10', cap: '4' } }],
    run({ weights, values, cap }) {
      if (weights.length !== values.length) throw new Error('Give one value per weight.');
      const n = weights.length, dp = Array.from({ length: n + 1 }, () => Array(cap + 1).fill(0)), frames = [];
      const cols = Array.from({ length: cap + 1 }, (_, w) => String(w));
      const rowLabels = ['none', ...weights.map((wt, i) => `item ${i + 1} (w${wt}, v${values[i]})`)];
      const view = (hl) => ({ cols, rows: dp.map((r) => r.slice()), rowLabels, corner: 'items \\ W', hl: hl || {} });
      frames.push(Object.assign({ line: 0, note: 'The row "none" (no items) and the column for capacity 0 are all 0: with no items, or no room, nothing can be packed.' }, view()));
      for (let i = 1; i <= n; i++) for (let w = 0; w <= cap; w++) {
        const wt = weights[i - 1], v = values[i - 1];
        dp[i][w] = dp[i - 1][w];
        if (wt <= w && dp[i - 1][w - wt] + v > dp[i][w]) {
          dp[i][w] = dp[i - 1][w - wt] + v;
          frames.push(Object.assign({ line: 3, note: `Item ${i} fits in ${w}: take it. ${dp[i - 1][w - wt]} + ${v} = ${dp[i][w]} beats skipping (${dp[i - 1][w]}).` }, view({ [`${i},${w}`]: 'write', [`${i - 1},${w - wt}`]: 'compare', [`${i - 1},${w}`]: 'compare' })));
        } else {
          frames.push(Object.assign({ line: 2, note: wt > w ? `Item ${i} is too heavy for ${w}: skip it, value ${dp[i][w]}.` : `Taking item ${i} does not beat skipping it here, so the value stays ${dp[i][w]}.` }, view({ [`${i},${w}`]: 'write', [`${i - 1},${w}`]: 'compare' })));
        }
      }
      const chosen = [];
      let w = cap;
      for (let i = n; i >= 1; i--) {
        const hl = { [`${i},${w}`]: 'path' };
        const taken = dp[i][w] !== dp[i - 1][w];
        const from = w;
        if (taken) { chosen.push(i); w -= weights[i - 1]; hl[`${i - 1},${w}`] = 'current'; }
        frames.push(Object.assign({ line: 4, note: taken ? `Item ${i} changed the value, so the best set needs it: take it. Step to capacity ${w} (was ${from}).` : `Item ${i} did not change the value, so it was skipped.` }, view(hl)));
      }
      chosen.reverse();
      frames.push(Object.assign({ line: 5, note: `Done. Best value ${dp[n][cap]}, taking items ${chosen.length ? chosen.join(', ') : 'none'}.` }, view({ [`${n},${cap}`]: 'final' })));
      return { frames, result: { best: dp[n][cap], items: chosen } };
    },
    gen(r) { const n = Math.floor(r() * 5); return { weights: H.ints(r, n, 1, 6), values: H.ints(r, n, 0, 9), cap: Math.floor(r() * 12) }; },
    tests: [{ input: { weights: [1, 3, 4, 5], values: [1, 4, 5, 7], cap: 7 }, expect: { best: 9, items: [2, 3] } }, { input: { weights: [], values: [], cap: 5 }, expect: { best: 0, items: [] } }, { input: { weights: [5], values: [10], cap: 4 }, expect: { best: 0, items: [] } }, { input: { weights: [2, 2], values: [3, 3], cap: 4 }, expect: { best: 6, items: [1, 2] } }],
  });

  /* ---------- array view: unbounded knapsack ---------- */
  A.add({
    id: 'knapsack-unbounded', name: 'Unbounded knapsack', domain: 'dsa', skill: 'dsa.paradigms', view: 'array', family: 'Dynamic programming',
    summary: 'Fill a bag with as many copies of each item type as you like, so the total value is as large as possible within the weight limit. Let best[w] be the most value that fits in capacity w. Each new capacity tries every item once more, since an item may be used again: best[w] = best[w - weight] + value. Keep the best candidate and remember which item gave it, so the traceback can list the items.',
    complexity: [['Time', 'O(n × W)'], ['Extra space', 'O(W)'], ['Note', 'pseudo-polynomial in W']],
    code: ['best[w] = 0 for all w; choice[w] = none', 'for w from 1 to W (upward):', '  for each item i (in the given order):', '    if weight[i] <= w and best[w - weight[i]] + value[i] > best[w]: best[w] = that; choice[w] = i', 'traceback from W: take choice[w], subtract its weight, repeat until none', 'done: best[W] is the best value'],
    inputs: [{ key: 'weights', label: 'Item weights', type: 'numbers', default: '1 3 4 5', max: 6, min: 0, lo: 1, hi: 9, int: true }, { key: 'values', label: 'Item values (same order)', type: 'numbers', default: '1 4 5 7', max: 6, min: 0, lo: 0, hi: 20, int: true }, { key: 'cap', label: 'Capacity W', type: 'int', default: '7', lo: 0, hi: 15 }],
    presets: [{ label: 'Reuse pays (weight 2, value 3)', values: { weights: '2', values: '3', cap: '7' } }, { label: 'Classic (cap 7)', values: { weights: '1 3 4 5', values: '1 4 5 7', cap: '7' } }],
    run({ weights, values, cap }) {
      if (weights.length !== values.length) throw new Error('Give one value per weight.');
      const best = Array(cap + 1).fill(0), choice = Array(cap + 1).fill(null), frames = [];
      const row = (hl, ptr) => [{ label: 'best value', cells: best.slice(), hl: hl || {}, ptr: ptr || {} }];
      frames.push({ line: 0, note: `Capacity 0 holds nothing, so its value is 0. Each capacity from 1 to ${cap} is worked out in turn.`, rows: row({ 0: 'done' }) });
      for (let w = 1; w <= cap; w++) {
        for (let i = 0; i < weights.length; i++) {
          const wt = weights[i], v = values[i];
          if (wt <= w && best[w - wt] + v > best[w]) {
            best[w] = best[w - wt] + v; choice[w] = i + 1;
            frames.push({ line: 3, note: `Item ${i + 1} fits in ${w}: ${best[w - wt]} + ${v} = ${best[w]}. That beats the old best. Keep it.`, rows: row({ [w]: 'write', [w - wt]: 'compare' }, { w }) });
          }
        }
        if (choice[w] == null) frames.push({ line: 2, note: `No item adds value at capacity ${w}, so it stays ${best[w]}.`, rows: row({ [w]: 'done' }, { w }) });
      }
      const picked = [];
      let w = cap;
      while (w > 0 && choice[w] != null) {
        const i = choice[w] - 1; picked.push(i + 1);
        frames.push({ line: 4, note: `Traceback: at ${w}, item ${i + 1} was the last one added. Step back to ${w - weights[i]}.`, rows: row({ [w]: 'path', [w - weights[i]]: 'current' }, { w }) });
        w -= weights[i];
      }
      frames.push({ line: 5, note: `Done. Best value ${best[cap]} from items ${picked.length ? picked.join(', ') : 'none'} (an item may repeat).`, rows: row({ [cap]: 'final' }, { w: cap }) });
      return { frames, result: { best: best[cap], items: picked } };
    },
    gen(r) { const n = Math.floor(r() * 4); return { weights: H.ints(r, n, 1, 6), values: H.ints(r, n, 0, 9), cap: Math.floor(r() * 12) }; },
    tests: [{ input: { weights: [1, 3, 4, 5], values: [1, 4, 5, 7], cap: 7 }, expect: { best: 9, items: [1, 1, 4] } }, { input: { weights: [2], values: [3], cap: 7 }, expect: { best: 9, items: [1, 1, 1] } }, { input: { weights: [5], values: [10], cap: 4 }, expect: { best: 0, items: [] } }, { input: { weights: [1], values: [2], cap: 0 }, expect: { best: 0, items: [] } }],
  });

  /* ---------- array view: longest increasing subsequence, patience ---------- */
  A.add({
    id: 'lis', name: 'Longest increasing subsequence (O(n log n), patience)', domain: 'dsa', skill: 'dsa.paradigms', view: 'array', family: 'Dynamic programming',
    summary: 'Find the longest subsequence of values, taken in their original order with gaps allowed, that strictly increases. Keep a "tails" row: tails[k] is the smallest value that ends an increasing subsequence of length k+1. For each new value, binary search the first tail that is not smaller than it. Replace that tail, or extend the row if none is. Each replacement keeps a better end for future subsequences, and a back-pointer lets the traceback rebuild one longest subsequence. This is the textbook O(n log n) method, not the O(n²) table.',
    complexity: [['Time', 'O(n log n)'], ['Extra space', 'O(n)'], ['Note', 'tails is not itself a subsequence; the traceback rebuilds one']],
    code: ['tails = []; for each value x in order:', '  pos = first index in tails with tails[pos] >= x (binary search)', '  parent[x] = the element at tails[pos-1] (or none if pos is 0)', '  put x at tails[pos] (append if pos == length of tails)', 'traceback: start at the last tail, follow parent links, reverse', 'done: length = len(tails), sequence = the traceback'],
    inputs: [{ key: 'arr', label: 'Numbers', type: 'numbers', default: '10 9 2 5 3 7 101 18', max: 10, min: 0, lo: -20, hi: 200, int: true }],
    presets: [{ label: 'Classic (length 4)', values: { arr: '10 9 2 5 3 7 101 18' } }, { label: 'Repeats (strict)', values: { arr: '2 2 2 2' } }],
    run({ arr }) {
      const tails = [], tailIdx = [], parent = Array(arr.length).fill(null), frames = [];
      const rows = (hl, ptr, cur, onTails) => [{ label: 'input', cells: arr.slice(), hl: cur != null ? { [cur]: 'current' } : {}, ptr: onTails ? {} : (ptr || {}) }, { label: 'tails', cells: tails.slice(), hl: hl || {}, ptr: onTails ? (ptr || {}) : {} }];
      frames.push({ line: 0, note: arr.length ? `Read the ${arr.length} values in order and keep the tails row.` : 'No values, so the answer is 0.', rows: rows() });
      arr.forEach((x, i) => {
        let lo = 0, hi = tails.length;
        while (lo < hi) { const mid = (lo + hi) >> 1; if (tails[mid] < x) lo = mid + 1; else hi = mid; }
        const pos = lo;
        parent[i] = pos > 0 ? tailIdx[pos - 1] : null;
        const extend = pos === tails.length, old = tails[pos];
        tails[pos] = x; tailIdx[pos] = i;
        frames.push({ line: 3, note: extend ? `${x} is bigger than every tail, so it extends the row to length ${tails.length}.` : `${x} replaces ${old}, the first tail that is not smaller than it. A smaller tail gives later values more room to extend it.`, rows: rows({ [pos]: extend ? 'write' : 'swap' }, { pos }, i, true) });
      });
      const seq = [];
      if (tails.length) {
        let k = tailIdx[tails.length - 1];
        while (k != null) { seq.push(arr[k]); frames.push({ line: 4, note: `Traceback: ${arr[k]} is in the subsequence. Its back-pointer gives the element before it in the subsequence.`, rows: rows({}, {}, k) }); k = parent[k]; }
        seq.reverse();
      }
      frames.push({ line: 5, note: `Done. Longest increasing subsequence has length ${tails.length}: ${seq.join(' < ') || 'empty'}.`, rows: rows(Object.fromEntries(tails.map((_, p) => [p, 'done']))) });
      return { frames, result: { length: tails.length, sequence: seq } };
    },
    gen(r) { return { arr: H.ints(r, Math.floor(r() * 9), -5, 12) }; },
    tests: [{ input: { arr: [10, 9, 2, 5, 3, 7, 101, 18] }, expect: { length: 4, sequence: [2, 3, 7, 18] } }, { input: { arr: [] }, expect: { length: 0, sequence: [] } }, { input: { arr: [2, 2, 2] }, expect: { length: 1, sequence: [2] } }, { input: { arr: [1, 2, 3] }, expect: { length: 3, sequence: [1, 2, 3] } }],
  });

  /* ---------- table view: edit distance (Levenshtein) ---------- */
  A.add({
    id: 'edit-distance', name: 'Edit distance (Levenshtein)', domain: 'dsa', skill: 'dsa.paradigms', view: 'table', family: 'Dynamic programming',
    summary: 'Count the fewest single-character edits (insert, delete or substitute one character) that turn string A into string B. Cell [i][j] is the distance between the first i characters of A and the first j of B. Each cell takes the cheapest of three moves: delete from A (the cell above, plus 1), insert into B (the cell to the left, plus 1), or match or substitute (the diagonal, plus 0 or 1). The traceback reads the edits back in order.',
    complexity: [['Time', 'O(m × n)'], ['Extra space', 'O(m × n) table, or O(min(m, n)) for the distance only']],
    code: ['dp[i][0] = i; dp[0][j] = j', 'for i in 1..m, j in 1..n:', '  cost = 0 if A[i] == B[j] else 1', '  dp[i][j] = min(dp[i-1][j] + 1, dp[i][j-1] + 1, dp[i-1][j-1] + cost)', 'traceback from dp[m][n]: diagonal first, then delete, then insert', 'done: dp[m][n] is the edit distance'],
    inputs: [{ key: 'a', label: 'String A', type: 'text', default: 'cat', max: 8 }, { key: 'b', label: 'String B', type: 'text', default: 'cut', max: 8 }],
    presets: [{ label: 'kitten to sitting', values: { a: 'kitten', b: 'sitting' } }, { label: 'Empty A', values: { a: '', b: 'abc' } }],
    run({ a, b }) {
      const m = a.length, n = b.length, dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0)), frames = [];
      const view = (hl) => ({ cols: ['ε', ...b], rows: dp.map((r) => r.slice()), rowLabels: ['ε', ...a], corner: 'A \\ B', hl: hl || {} });
      for (let i = 0; i <= m; i++) dp[i][0] = i;
      for (let j = 0; j <= n; j++) dp[0][j] = j;
      frames.push(Object.assign({ line: 0, note: 'The first column counts deletes: a prefix of A against an empty B needs one delete per letter, so 0, 1, 2, and so on. The first row counts inserts the same way.' }, view()));
      for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
        const why = cost === 0 ? `${a[i - 1]} = ${b[j - 1]}, so the diagonal costs nothing: ${dp[i - 1][j - 1]}` : `${a[i - 1]} ≠ ${b[j - 1]}, so the diagonal costs 1: ${dp[i - 1][j - 1] + 1}`;
        frames.push(Object.assign({ line: 3, note: `${why}. Cheapest of the three moves is ${dp[i][j]}.` }, view({ [`${i},${j}`]: 'write', [`${i - 1},${j - 1}`]: 'compare', [`${i - 1},${j}`]: 'compare', [`${i},${j - 1}`]: 'compare' })));
      }
      const ops = [];
      const WHY = { match: 'the letters are equal and the diagonal costs nothing', substitute: 'the diagonal plus 1 gave this cell', delete: 'the cell above plus 1 gave this cell', insert: 'the cell to the left plus 1 gave this cell' };
      let i = m, j = n;
      const hl = {};
      while (i > 0 || j > 0) {
        hl[`${i},${j}`] = 'path';
        let op;
        if (i > 0 && j > 0 && a[i - 1] === b[j - 1] && dp[i][j] === dp[i - 1][j - 1]) { op = 'match'; i--; j--; }
        else if (i > 0 && j > 0 && dp[i][j] === dp[i - 1][j - 1] + 1) { op = 'substitute'; i--; j--; }
        else if (i > 0 && dp[i][j] === dp[i - 1][j] + 1) { op = 'delete'; i--; }
        else { op = 'insert'; j--; }
        ops.push(op);
        frames.push(Object.assign({ line: 4, note: `Traceback: ${op}, because ${WHY[op]}. Move to cell [${i}][${j}].` }, view(Object.assign({}, hl, { [`${i},${j}`]: 'current' }))));
      }
      ops.reverse();
      frames.push(Object.assign({ line: 5, note: `Done. Edit distance ${dp[m][n]}. Edits in order: ${ops.join(', ') || 'none'}.` }, view({ [`${m},${n}`]: 'final' })));
      return { frames, result: { distance: dp[m][n], operations: ops } };
    },
    gen(r) { const s = (k) => Array.from({ length: k }, () => 'abc'[Math.floor(r() * 3)]).join(''); return { a: s(Math.floor(r() * 6)), b: s(Math.floor(r() * 6)) }; },
    tests: [{ input: { a: 'cat', b: 'cut' }, expect: { distance: 1, operations: ['match', 'substitute', 'match'] } }, { input: { a: 'ab', b: 'b' }, expect: { distance: 1, operations: ['delete', 'match'] } }, { input: { a: '', b: 'abc' }, expect: { distance: 3, operations: ['insert', 'insert', 'insert'] } }, { input: { a: 'abc', b: 'abc' }, expect: { distance: 0, operations: ['match', 'match', 'match'] } }],
  });

  /* ---------- table view: matrix chain multiplication ---------- */
  A.add({
    id: 'matrix-chain', name: 'Matrix chain multiplication', domain: 'dsa', skill: 'dsa.paradigms', view: 'table', family: 'Dynamic programming',
    summary: 'Multiplying a chain of matrices gives the same result whatever the bracketing, but the number of scalar multiplications (single number-by-number products) can differ a lot. Matrix i has size p[i-1] × p[i]. Let m[i][j] be the fewest multiplications for matrices i to j. Try every split point k: the cost is the two halves plus p[i-1] × p[k] × p[j] for joining them. The table is filled by chain length, so every half is ready before it is needed.',
    complexity: [['Time', 'O(n³)'], ['Extra space', 'O(n²)']],
    code: ['m[i][i] = 0 for every single matrix', 'for chain length L from 2 to n, and each start i (end j = i + L - 1):', '  for each split k from i to j-1: cost = m[i][k] + m[k+1][j] + p[i-1]*p[k]*p[j]', '  m[i][j] = the smallest cost (first k wins a tie); split[i][j] = that k', 'traceback from [1][n]: put brackets around each split', 'done: m[1][n] is the fewest multiplications'],
    inputs: [{ key: 'dims', label: 'Dimensions p (matrix i is p[i-1] × p[i])', type: 'numbers', default: '10 30 5 60', max: 7, min: 0, lo: 1, hi: 100, int: true }],
    presets: [{ label: 'Bracketing matters (10 30 5 60)', values: { dims: '10 30 5 60' } }, { label: 'One matrix (nothing to multiply)', values: { dims: '4 9' } }],
    run({ dims }) {
      const n = Math.max(0, dims.length - 1), frames = [];
      const names = Array.from({ length: n }, (_, i) => `A${i + 1}`);
      const m = Array.from({ length: n + 1 }, () => Array(n + 1).fill(null));
      const split = Array.from({ length: n + 1 }, () => Array(n + 1).fill(null));
      for (let i = 1; i <= n; i++) m[i][i] = 0;
      const key = (i, j) => `${i - 1},${j - 1}`;
      const view = (hl) => ({ cols: names, rows: Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => (c >= r ? m[r + 1][c + 1] : null))), rowLabels: names, corner: 'i \\ j', hl: hl || {} });
      if (n === 0) {
        frames.push(Object.assign({ line: -1, note: 'Fewer than two dimensions means there are no matrices to multiply, so the cost is 0.' }, view()));
        frames.push(Object.assign({ line: 5, note: 'Done. Cost 0.' }, view()));
        return { frames, result: { cost: 0, parens: '' } };
      }
      frames.push(Object.assign({ line: 0, note: `${n} matrices. Single matrices cost nothing, so the diagonal is 0.` }, view()));
      for (let len = 2; len <= n; len++) for (let i = 1; i + len - 1 <= n; i++) {
        const j = i + len - 1;
        let best = Infinity, bestK = null;
        for (let k = i; k < j; k++) {
          const cand = m[i][k] + m[k + 1][j] + dims[i - 1] * dims[k] * dims[j];
          const better = cand < best;
          if (better) { best = cand; bestK = k; }
          frames.push(Object.assign({ line: 2, note: `Split after A${k}: ${m[i][k]} + ${m[k + 1][j]} + ${dims[i - 1]}×${dims[k]}×${dims[j]} = ${cand}.${better ? ' Best so far.' : ' Not better.'}` }, view({ [key(i, j)]: 'write', [key(i, k)]: 'compare', [key(k + 1, j)]: 'compare' })));
        }
        m[i][j] = best; split[i][j] = bestK;
        frames.push(Object.assign({ line: 3, note: `m[A${i}..A${j}] = ${best}, best split after A${bestK}.` }, view({ [key(i, j)]: 'done' })));
      }
      const paren = (i, j) => {
        if (i === j) return `A${i}`;
        const k = split[i][j];
        frames.push(Object.assign({ line: 4, note: `Traceback: A${i}..A${j} is split after A${k}, so bracket it there.` }, view({ [key(i, j)]: 'path' })));
        return `(${paren(i, k)} ${paren(k + 1, j)})`;
      };
      const parens = paren(1, n);
      frames.push(Object.assign({ line: 5, note: `Done. Fewest multiplications ${m[1][n]}, bracketed as ${parens}.` }, view({ [key(1, n)]: 'final' })));
      return { frames, result: { cost: m[1][n], parens } };
    },
    gen(r) { return { dims: H.ints(r, 2 + Math.floor(r() * 4), 1, 9) }; },
    tests: [{ input: { dims: [10, 30, 5, 60] }, expect: { cost: 4500, parens: '((A1 A2) A3)' } }, { input: { dims: [4, 9] }, expect: { cost: 0, parens: 'A1' } }, { input: { dims: [2, 3, 4] }, expect: { cost: 24, parens: '(A1 A2)' } }, { input: { dims: [] }, expect: { cost: 0, parens: '' } }],
  });

  /* ---------- array view: rod cutting ---------- */
  A.add({
    id: 'rod-cutting', name: 'Rod cutting', domain: 'dsa', skill: 'dsa.paradigms', view: 'array', family: 'Dynamic programming',
    summary: 'A rod of length n can be cut into pieces. Each length has a price, and the goal is the most money from one rod. Let r[j] be the best revenue for a rod of length j. Its first piece has some length i, which earns price[i] (the price of a piece of length i) and leaves a rod of length j - i. So r[j] = the best over i of price[i] + r[j - i]. A second row remembers the first piece that gave the best answer, so the traceback can list the cuts.',
    complexity: [['Time', 'O(n²)'], ['Extra space', 'O(n)'], ['Note', 'a special case of unbounded knapsack: weight = piece length, capacity = n']],
    code: ['r[0] = 0', 'for length j from 1 to n:', '  for first piece i from 1 to j:', '    if price[i] + r[j-i] > r[j]: r[j] = price[i] + r[j-i]; first[j] = i', 'traceback from n: cut off first[j], go to j - first[j], repeat', 'done: r[n] is the best revenue'],
    inputs: [{ key: 'prices', label: 'Price of each length 1, 2, 3, …', type: 'numbers', default: '1 5 8 9 10 17 17 20', max: 8, min: 0, lo: 0, hi: 30, int: true }],
    presets: [{ label: 'Classic (length 8)', values: { prices: '1 5 8 9 10 17 17 20' } }, { label: 'Whole rod wins (length 1: 2, length 2: 5)', values: { prices: '2 5' } }],
    run({ prices }) {
      const n = prices.length, p = [0, ...prices], r = Array(n + 1).fill(0), first = Array(n + 1).fill(null), frames = [];
      const row = (hl, ptr) => [{ label: 'best revenue r', cells: r.slice(), hl: hl || {}, ptr: ptr || {} }];
      frames.push({ line: 0, note: 'A rod of length 0 earns nothing. Each longer length is built from the best shorter ones.', rows: row({ 0: 'done' }) });
      for (let j = 1; j <= n; j++) {
        for (let i = 1; i <= j; i++) {
          const cand = p[i] + r[j - i];
          if (cand > r[j] || first[j] == null) {
            if (first[j] == null || cand > r[j]) { r[j] = cand; first[j] = i; }
          }
          frames.push({ line: 3, note: `First piece ${i} for length ${j}: price ${p[i]} + r[${j - i}] (${r[j - i]}) = ${cand}.${first[j] === i ? ' Best so far.' : ' Not better.'}`, rows: row({ [j]: 'write', [j - i]: 'compare' }, { j }) });
        }
      }
      const cuts = [];
      let j = n;
      while (j > 0) {
        const i = first[j]; cuts.push(i);
        frames.push({ line: 4, note: `Traceback: cut off a piece of ${i}. Remaining length ${j - i}.`, rows: row({ [j]: 'path', [j - i]: 'current' }, { j }) });
        j -= i;
      }
      frames.push({ line: 5, note: `Done. Best revenue ${r[n]}. Pieces: ${cuts.join(' + ') || 'none'}.`, rows: row({ [n]: 'final' }, { j: n }) });
      return { frames, result: { revenue: r[n], cuts } };
    },
    gen(r) { return { prices: H.ints(r, Math.floor(r() * 6), 0, 9) }; },
    tests: [{ input: { prices: [1, 5, 8, 9, 10, 17, 17, 20] }, expect: { revenue: 22, cuts: [2, 6] } }, { input: { prices: [1, 5, 8, 9] }, expect: { revenue: 10, cuts: [2, 2] } }, { input: { prices: [] }, expect: { revenue: 0, cuts: [] } }, { input: { prices: [2, 5] }, expect: { revenue: 5, cuts: [2] } }],
  });

  /* ---------- table view: subset sum ---------- */
  A.add({
    id: 'subset-sum', name: 'Subset sum', domain: 'dsa', skill: 'dsa.paradigms', view: 'table', family: 'Dynamic programming',
    summary: 'Decide whether some of the numbers add up exactly to a target, using each number at most once. Cell [i][s] is 1 if some subset of the first i numbers sums to s, otherwise 0. A sum s is reachable after item i if it was reachable before (skip the item), or if s minus the item is reachable before (take it). The traceback picks one subset that works. Subset sum is NP-complete, so no method is known to be fast on every input. This table takes time proportional to the count of numbers times the target, so it is practical only when the target is small.',
    complexity: [['Time', 'O(n × T)'], ['Extra space', 'O(n × T) table, or O(T) with one row'], ['Note', 'pseudo-polynomial: time grows with the target value, not only with the count of numbers']],
    code: ['can[0][0] = 1; can[0][s] = 0 for s > 0', 'for item i from 1 to n, and sum s from 0 to T:', '  can[i][s] = can[i-1][s] OR (a[i] <= s AND can[i-1][s - a[i]])', 'traceback from [n][T]: if can[i-1][s] is 1, skip item i; else take it and subtract', 'done: the taken items are a subset, or there is none', 'if can[n][T] is 0 there is no subset'],
    inputs: [{ key: 'nums', label: 'Numbers', type: 'numbers', default: '3 34 4 12 5 2', max: 6, min: 0, lo: 1, hi: 40, int: true }, { key: 'target', label: 'Target sum T', type: 'int', default: '9', lo: 0, hi: 30 }],
    presets: [{ label: 'Classic (target 9)', values: { nums: '3 34 4 12 5 2', target: '9' } }, { label: 'No subset (2 and 4, target 5)', values: { nums: '2 4', target: '5' } }],
    run({ nums, target }) {
      const n = nums.length, T = target, frames = [];
      const can = Array.from({ length: n + 1 }, () => Array(T + 1).fill(0));
      can[0][0] = 1;
      const rowLabels = ['none', ...nums.map((v, i) => `item ${i + 1} (${v})`)];
      const view = (hl) => ({ cols: Array.from({ length: T + 1 }, (_, s) => String(s)), rows: can.map((r) => r.slice()), rowLabels, corner: 'items \\ sum', hl: hl || {} });
      frames.push(Object.assign({ line: 0, note: 'Using no items, only the sum 0 is reachable. The first row is 1 at 0 and 0 elsewhere.' }, view()));
      for (let i = 1; i <= n; i++) for (let s = 0; s <= T; s++) {
        const a = nums[i - 1];
        const skip = can[i - 1][s];
        const take = a <= s ? can[i - 1][s - a] : 0;
        can[i][s] = skip | take;
        const note = skip ? `Sum ${s} was already reachable without item ${i}: 1.` : take ? `Sum ${s} is reachable with item ${i} (${s - a} was reachable before): 1.` : `Sum ${s} is not reachable: 0.`;
        const hl = { [`${i},${s}`]: 'write', [`${i - 1},${s}`]: 'compare' };
        if (a <= s) hl[`${i - 1},${s - a}`] = 'compare';
        frames.push(Object.assign({ line: 2, note }, view(hl)));
      }
      if (!can[n][T]) {
        frames.push(Object.assign({ line: 5, note: `No subset sums to ${T}, so the answer is "no answer".` }, view({ [`${n},${T}`]: 'miss' })));
        return { frames, result: null };
      }
      const taken = [];
      let s = T;
      for (let i = n; i >= 1; i--) {
        const skipOk = can[i - 1][s] === 1;
        if (!skipOk) { taken.push(nums[i - 1]); s -= nums[i - 1]; }
        frames.push(Object.assign({ line: 3, note: skipOk ? `Item ${i} is not needed: sum ${s} is reachable without it, so skip it.` : `Item ${i} (${nums[i - 1]}) is needed, so take it. Remaining sum ${s}.` }, view({ [`${i},${s}`]: 'path' })));
      }
      taken.reverse();
      frames.push(Object.assign({ line: 4, note: `Done. Subset ${taken.length ? taken.join(' + ') : '(empty)'} = ${T}.` }, view({ [`${n},${T}`]: 'final' })));
      return { frames, result: taken };
    },
    gen(r) { return { nums: H.ints(r, Math.floor(r() * 6), 1, 9), target: Math.floor(r() * 16) }; },
    tests: [{ input: { nums: [3, 34, 4, 12, 5, 2], target: 9 }, expect: [4, 5] }, { input: { nums: [2, 4], target: 5 }, expect: null }, { input: { nums: [], target: 0 }, expect: [] }, { input: { nums: [7], target: 0 }, expect: [] }],
  });

  /* ---------- table view: longest palindromic subsequence ---------- */
  A.add({
    id: 'longest-palindromic-subsequence', name: 'Longest palindromic subsequence', domain: 'dsa', skill: 'dsa.paradigms', view: 'table', family: 'Dynamic programming',
    summary: 'Find the longest subsequence (letters in order, gaps allowed) that reads the same forwards and backwards. Cell [i][j] is the answer for the substring from i to j. If the two end letters match, they wrap the best answer for the inside, adding 2. If they differ, drop one end and take the better of the two results. The traceback rebuilds one palindrome from the outside in.',
    complexity: [['Time', 'O(n²)'], ['Extra space', 'O(n²) table']],
    code: ['dp[i][i] = 1 for each single letter', 'for substring length L from 2 to n, start i, end j = i + L - 1:', '  if s[i] == s[j]: dp[i][j] = dp[i+1][j-1] + 2  (just 2 when j = i + 1)', '  else: dp[i][j] = max(dp[i+1][j], dp[i][j-1])', 'traceback: a match takes both ends; on a tie, drop the left end', 'done: the taken letters, then the middle, then mirrored, form a palindrome'],
    inputs: [{ key: 's', label: 'Text', type: 'text', default: 'bbbab', max: 9 }],
    presets: [{ label: 'Classic (bbbab)', values: { s: 'bbbab' } }, { label: 'No repeats (abc)', values: { s: 'abc' } }],
    run({ s }) {
      const n = s.length, frames = [];
      const dp = Array.from({ length: n }, () => Array(n).fill(null));
      const chars = s.split('');
      const view = (hl) => ({ cols: chars.slice(), rows: dp.map((r) => r.map((v, j) => (v == null ? null : v))), rowLabels: chars.slice(), corner: 'i \\ j', hl: hl || {} });
      if (n === 0) {
        frames.push(Object.assign({ line: -1, note: 'The text is empty, so the longest palindrome is empty.' }, view()));
        frames.push(Object.assign({ line: 5, note: 'Done: length 0.' }, view()));
        return { frames, result: { length: 0, text: '' } };
      }
      for (let i = 0; i < n; i++) dp[i][i] = 1;
      frames.push(Object.assign({ line: 0, note: 'Every single letter is a palindrome of length 1. The diagonal is filled first.' }, view()));
      for (let L = 2; L <= n; L++) for (let i = 0; i + L - 1 < n; i++) {
        const j = i + L - 1;
        let v;
        if (chars[i] === chars[j]) {
          const inner = j - 1 >= i + 1 ? dp[i + 1][j - 1] : 0;
          v = inner + 2;
          frames.push(Object.assign({ line: 2, note: `${chars[i]} = ${chars[j]}: the two end letters wrap the best inside (${inner}), giving ${inner} + 2 = ${v}.` }, view({ [`${i},${j}`]: 'write', [`${i + 1},${j - 1}`]: 'compare' })));
        } else {
          v = Math.max(dp[i + 1][j], dp[i][j - 1]);
          frames.push(Object.assign({ line: 3, note: `${chars[i]} ≠ ${chars[j]}: drop one end. Better of ${dp[i + 1][j]} and ${dp[i][j - 1]} is ${v}.` }, view({ [`${i},${j}`]: 'write', [`${i + 1},${j}`]: 'compare', [`${i},${j - 1}`]: 'compare' })));
        }
        dp[i][j] = v;
      }
      const left = [];
      let mid = null, i = 0, j = n - 1;
      while (i <= j) {
        const hl = { [`${i},${j}`]: 'path' };
        if (i === j) { mid = chars[i]; frames.push(Object.assign({ line: 4, note: `One letter left: ${chars[i]} is the middle.` }, view(hl))); break; }
        if (chars[i] === chars[j]) {
          left.push(chars[i]);
          frames.push(Object.assign({ line: 4, note: `Ends ${chars[i]} and ${chars[j]} match: take both.` }, view(hl)));
          i++; j--;
        } else if (dp[i + 1][j] >= dp[i][j - 1]) {
          frames.push(Object.assign({ line: 4, note: `Ends differ and the inside is at least as good: drop ${chars[i]}.` }, view(hl)));
          i++;
        } else {
          frames.push(Object.assign({ line: 4, note: `Ends differ and the other side is better: drop ${chars[j]}.` }, view(hl)));
          j--;
        }
      }
      const text = left.join('') + (mid == null ? '' : mid) + left.slice().reverse().join('');
      frames.push(Object.assign({ line: 5, note: `Done. Longest palindrome ${text} has length ${dp[0][n - 1]}.` }, view({ [`0,${n - 1}`]: 'final' })));
      return { frames, result: { length: dp[0][n - 1], text } };
    },
    gen(r) { return { s: Array.from({ length: Math.floor(r() * 7) }, () => 'abc'[Math.floor(r() * 3)]).join('') }; },
    tests: [{ input: { s: 'bbbab' }, expect: { length: 4, text: 'bbbb' } }, { input: { s: 'abc' }, expect: { length: 1, text: 'c' } }, { input: { s: '' }, expect: { length: 0, text: '' } }, { input: { s: 'aa' }, expect: { length: 2, text: 'aa' } }],
  });

  /* ---------- array view: word break ---------- */
  A.add({
    id: 'word-break', name: 'Word break', domain: 'dsa', skill: 'dsa.paradigms', view: 'array', family: 'Dynamic programming',
    summary: 'Decide whether a string can be split into dictionary words, and if so, find one split. Let ok[i] be true when the first i letters can be split. Position i is reachable if some earlier reachable position j has the piece from j to i in the dictionary. Storing the first such j for each position lets the traceback walk back from the end and rebuild the words.',
    complexity: [['Time', 'O(n³) worst case: n² substring checks, and each check copies up to n letters'], ['Extra space', 'O(n)']],
    code: ['ok[0] = true; prev[0] = none', 'for end i from 1 to n:', '  for start j from 0 to i-1, in order:', '    if ok[j] and text[j..i) is a word: ok[i] = true; prev[i] = j; stop', 'traceback from n: take text[prev..i), move to prev, repeat', 'done: the words in order, or no answer'],
    inputs: [{ key: 'text', label: 'Text', type: 'text', default: 'leetcode', max: 12 }, { key: 'words', label: 'Dictionary (comma separated)', type: 'text', default: 'leet, code', max: 60 }],
    presets: [{ label: 'Two words (leet, code)', values: { text: 'leetcode', words: 'leet, code' } }, { label: 'No split (catsandog)', values: { text: 'catsandog', words: 'cats, dog, sand, and, cat' } }],
    run({ text, words }) {
      const dict = new Set(words.split(',').map((w) => w.trim()).filter(Boolean));
      const n = text.length, ok = Array(n + 1).fill(0), prev = Array(n + 1).fill(null), frames = [];
      const row = (hl, ptr) => [{ label: 'reachable (1 = yes)', cells: ok.slice(), hl: hl || {}, ptr: ptr || {}, idx: true }];
      ok[0] = 1;
      frames.push({ line: 0, note: 'The empty prefix can always be split (into no words). ok[0] = 1.', rows: row({ 0: 'done' }) });
      for (let i = 1; i <= n; i++) {
        let found = false;
        for (let j = 0; j < i && !found; j++) {
          const piece = text.slice(j, i);
          if (ok[j] && dict.has(piece)) {
            ok[i] = 1; prev[i] = j; found = true;
            frames.push({ line: 3, note: `Prefix ${j} is reachable and "${piece}" is a word: prefix ${i} is reachable.`, rows: row({ [i]: 'write', [j]: 'compare' }, { i }) });
          }
        }
        if (!found) frames.push({ line: 2, note: `No split ends at letter ${i}: prefix ${i} is not reachable.`, rows: row({ [i]: 'miss' }, { i }) });
      }
      if (!ok[n]) {
        frames.push({ line: 5, note: 'The whole text cannot be split into dictionary words, so the answer is "no answer".', rows: row({ [n]: 'miss' }, { i: n }) });
        return { frames, result: null };
      }
      const out = [];
      let i = n;
      while (i > 0) {
        const j = prev[i]; out.push(text.slice(j, i));
        frames.push({ line: 4, note: `Traceback: "${text.slice(j, i)}" is the last word. Step back to prefix ${j}.`, rows: row({ [i]: 'path', [j]: 'current' }, { i: j }) });
        i = j;
      }
      out.reverse();
      frames.push({ line: 5, note: `Done. Split: ${out.join(' + ') || 'empty text'}.`, rows: row({ [n]: 'final' }, { i: n }) });
      return { frames, result: out };
    },
    gen(r) { const a = 'abc'; const w = (k) => Array.from({ length: k }, () => a[Math.floor(r() * 3)]).join(''); return { text: w(Math.floor(r() * 7)), words: [w(1 + Math.floor(r() * 2)), w(1 + Math.floor(r() * 2))].join(', ') }; },
    tests: [{ input: { text: 'leetcode', words: 'leet, code' }, expect: ['leet', 'code'] }, { input: { text: 'catsandog', words: 'cats, dog, sand, and, cat' }, expect: null }, { input: { text: 'applepenapple', words: 'apple, pen' }, expect: ['apple', 'pen', 'apple'] }, { input: { text: '', words: 'a' }, expect: [] }],
  });

  /* ---------- array view: Catalan numbers ---------- */
  A.add({
    id: 'catalan', name: 'Catalan numbers', domain: 'dsa', skill: 'dsa.paradigms', view: 'array', family: 'Dynamic programming',
    summary: 'The Catalan numbers 1, 1, 2, 5, 14, 42 count many shapes at once: well-formed bracket strings with n pairs, and binary trees with n internal nodes. Each number is built from smaller ones. C[m] is the sum over i of C[i] × C[m - 1 - i]: split the structure into a left part of size i and a right part of the rest. The same answers are reused, so a table avoids repeated work.',
    complexity: [['Time', 'O(n²)'], ['Extra space', 'O(n)'], ['Closed form', 'C(2n, n) / (n + 1), a shortcut the lab does not use']],
    code: ['C[0] = 1', 'for m from 1 to n:', '  C[m] = 0', '  for i from 0 to m-1: C[m] += C[i] * C[m-1-i]', 'done: C[n] is the nth Catalan number'],
    inputs: [{ key: 'n', label: 'n', type: 'int', default: '5', lo: 0, hi: 15 }],
    presets: [{ label: 'n = 4 (14 shapes)', values: { n: '4' } }, { label: 'n = 0 (the empty shape)', values: { n: '0' } }],
    run({ n }) {
      const C = Array(n + 1).fill(0), frames = [];
      C[0] = 1;
      const row = (hl, ptr) => [{ label: 'C', cells: C.slice(), hl: hl || {}, ptr: ptr || {} }];
      frames.push({ line: 0, note: 'With no pairs there is exactly one shape, so C[0] = 1.', rows: row({ 0: 'done' }) });
      for (let m = 1; m <= n; m++) {
        C[m] = 0;
        for (let i = 0; i < m; i++) {
          const term = C[i] * C[m - 1 - i];
          C[m] += term;
          frames.push({ line: 3, note: `C[${m}] gets C[${i}] × C[${m - 1 - i}] = ${C[i]} × ${C[m - 1 - i]} = ${term}. Running total ${C[m]}.`, rows: row({ [m]: 'write', [i]: 'compare', [m - 1 - i]: 'compare' }, { m }) });
        }
      }
      frames.push({ line: 4, note: `Done. C[${n}] = ${C[n]}.`, rows: row({ [n]: 'final' }, { n }) });
      return { frames, result: C[n] };
    },
    gen(r) { return { n: Math.floor(r() * 9) }; },
    tests: [{ input: { n: 0 }, expect: 1 }, { input: { n: 1 }, expect: 1 }, { input: { n: 3 }, expect: 5 }, { input: { n: 4 }, expect: 14 }],
  });

  /* ---------- grid view: unique paths with blocked cells ---------- */
  A.add({
    id: 'grid-paths', name: 'Unique paths in a grid with blocked cells', domain: 'dsa', skill: 'dsa.paradigms', view: 'grid', family: 'Dynamic programming',
    summary: 'Count the routes from the top-left corner to the bottom-right corner when you may only move right or down, and some cells are walls. Each open cell gets the number of ways to reach it: the count from the cell above plus the count from the cell to the left. A wall gets 0, so routes cannot pass through it. Work row by row, so both neighbours are ready before they are added.',
    complexity: [['Time', 'O(rows × columns)'], ['Extra space', 'O(columns) with one row kept']],
    code: ['ways[0][0] = 1 if open, else 0', 'for each cell in reading order (row by row):', '  if the cell is a wall: ways = 0', '  else: ways = ways[above] + ways[left] (missing neighbours count 0)', 'done: ways at the bottom-right corner is the count'],
    inputs: [{ key: 'rows', label: 'Grid (rows separated by /, # is a wall, . is open)', type: 'text', default: '.../.#./...', max: 30 }],
    presets: [{ label: 'Centre wall (2 routes)', values: { rows: '.../.#./...' } }, { label: 'Blocked start (no route)', values: { rows: '#../.../...' } }],
    run({ rows }) {
      const lines = rows.split('/').map((s) => s.trim());
      const h = lines.length, w = lines[0].length;
      if (lines.some((s) => s.length !== w)) throw new Error('every row needs the same number of characters');
      if (!w) throw new Error('the grid needs at least one cell');
      const cells = lines.join('').split(''), ways = Array(w * h).fill(0), text = {}, frames = [];
      const view = (hl) => ({ w, h, cells: cells.map((c) => (c === '.' ? '.' : c)), hl: hl || {}, text: Object.assign({}, text) });
      frames.push(Object.assign({ line: 0, note: 'Start at the top-left corner. It holds 1 route if it is open, otherwise 0.' }, view({})));
      for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
        const k = r * w + c;
        if (cells[k] === '#') {
          ways[k] = 0;
          frames.push(Object.assign({ line: 2, note: `Cell (${r}, ${c}) is a wall: 0 routes.` }, view({ [k]: 'miss' })));
        } else if (r === 0 && c === 0) {
          ways[k] = 1;
          frames.push(Object.assign({ line: 0, note: 'Start cell is open: 1 route.' }, view({ [k]: 'write' })));
        } else {
          const up = r > 0 ? ways[k - w] : 0, left = c > 0 ? ways[k - 1] : 0;
          ways[k] = up + left;
          const hl = { [k]: 'write' };
          if (r > 0) hl[k - w] = 'compare';
          if (c > 0) hl[k - 1] = 'compare';
          frames.push(Object.assign({ line: 3, note: `Cell (${r}, ${c}): ${up} from above + ${left} from the left = ${ways[k]} routes.` }, view(hl)));
        }
        text[k] = String(ways[k]);
      }
      const end = w * h - 1;
      frames.push(Object.assign({ line: 4, note: `Done. ${ways[end]} route${ways[end] === 1 ? '' : 's'} to the bottom-right corner.` }, view({ [end]: 'final' })));
      return { frames, result: ways[end] };
    },
    gen(r) { const h = 1 + Math.floor(r() * 4), w = 1 + Math.floor(r() * 4); const rows = []; for (let i = 0; i < h; i++) { let s = ''; for (let j = 0; j < w; j++) s += r() < 0.2 ? '#' : '.'; rows.push(s); } return { rows: rows.join('/') }; },
    tests: [{ input: { rows: '.../.#./...' }, expect: 2 }, { input: { rows: '.' }, expect: 1 }, { input: { rows: '#' }, expect: 0 }, { input: { rows: '..../....' }, expect: 4 }],
  });

  /* ---------- table view: egg drop ---------- */
  A.add({
    id: 'egg-drop', name: 'Egg drop (minimum trials)', domain: 'dsa', skill: 'dsa.paradigms', view: 'table', family: 'Dynamic programming',
    summary: 'You have some eggs and a building with some floors. An egg breaks if dropped from floor x or higher, and survives otherwise. Each drop is one trial. Find the fewest trials that always settle the question in the worst case. The lab tries every drop floor for each cell, which costs O(K × F²); a binary search for the best floor would be faster, but this lab does not use it. Let dp[e][f] be the answer for e eggs and f floors. Dropping from floor x either breaks an egg, leaving e - 1 eggs for the floors below, or it survives, leaving e eggs for the floors above. Take the worst of those two and the best x.',
    complexity: [['Time', 'O(eggs × floors²) in this lab; a binary search over the floor would give O(eggs × floors × log floors)'], ['Extra space', 'O(eggs × floors)']],
    code: ['dp[1][f] = f (one egg must test floor by floor); dp[e][0] = 0', 'for eggs e from 2 to K, and floors f from 1 to F:', '  try every drop floor x from 1 to f', '  dp[e][f] = 1 + min over x of max(dp[e-1][x-1], dp[e][f-x])', 'done: dp[K][F] is the fewest trials in the worst case'],
    inputs: [{ key: 'eggs', label: 'Eggs K', type: 'int', default: '2', lo: 1, hi: 4 }, { key: 'floors', label: 'Floors F', type: 'int', default: '10', lo: 0, hi: 20 }],
    presets: [{ label: '2 eggs, 10 floors', values: { eggs: '2', floors: '10' } }, { label: '3 eggs, 14 floors', values: { eggs: '3', floors: '14' } }],
    run({ eggs, floors }) {
      const K = eggs, F = floors, frames = [];
      const dp = Array.from({ length: K + 1 }, () => Array(F + 1).fill(null));
      const names = Array.from({ length: K }, (_, i) => `${i + 1} egg${i ? 's' : ''}`);
      const view = (hl) => ({ cols: Array.from({ length: F + 1 }, (_, f) => String(f)), rows: dp.slice(1).map((r) => r.slice()), rowLabels: names, corner: 'eggs \\ floors', hl: hl || {} });
      for (let f = 0; f <= F; f++) dp[1][f] = f;
      dp[1][0] = 0;
      frames.push(Object.assign({ line: 0, note: 'With one egg you must test floors one by one, so the answer with one egg is the floor count.' }, view()));
      for (let e = 2; e <= K; e++) {
        dp[e][0] = 0;
        for (let f = 1; f <= F; f++) {
          let best = Infinity, bestX = 1;
          for (let x = 1; x <= f; x++) {
            const cand = 1 + Math.max(dp[e - 1][x - 1], dp[e][f - x]);
            if (cand < best) { best = cand; bestX = x; }
          }
          dp[e][f] = best;
          frames.push(Object.assign({ line: 3, note: `${e} eggs, ${f} floors: best first drop is floor ${bestX}. A break leaves ${dp[e - 1][bestX - 1]} trials below, a survival leaves ${dp[e][f - bestX]} above. Cost 1 + ${Math.max(dp[e - 1][bestX - 1], dp[e][f - bestX])} = ${best}.` }, view({ [`${e - 1},${f}`]: 'write', [`${e - 2},${bestX - 1}`]: 'compare', [`${e - 1},${f - bestX}`]: 'compare' })));
        }
      }
      frames.push(Object.assign({ line: 4, note: `Done. With ${K} eggs and ${F} floors, the worst case needs ${dp[K][F]} trials.` }, view({ [`${K - 1},${F}`]: 'final' })));
      return { frames, result: dp[K][F] };
    },
    gen(r) { return { eggs: 1 + Math.floor(r() * 3), floors: Math.floor(r() * 13) }; },
    tests: [{ input: { eggs: 1, floors: 10 }, expect: 10 }, { input: { eggs: 2, floors: 10 }, expect: 4 }, { input: { eggs: 3, floors: 14 }, expect: 4 }, { input: { eggs: 2, floors: 0 }, expect: 0 }],
  });
})();

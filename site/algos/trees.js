/* Algorithm Lab, group "trees": binary search trees, traversals, balanced trees (AVL, red-black, B-tree),
   range-query trees (segment tree, Fenwick tree), tree properties (LCA, height and diameter), expression
   trees and disjoint sets (union-find). Contract: docs/ALGO_BRIEF.md. Conventions: docs/algo_specs/trees.md. */
(function () {
  'use strict';
  const A = (typeof window !== 'undefined' ? window : globalThis).NXALGO;
  const { H } = A;

  /* ---------- shared helpers ---------- */
  const clear = (o) => { Object.keys(o).forEach((k) => { delete o[k]; }); return o; };
  const cmp = (x, y) => (x < y ? -1 : x > y ? 1 : 0);

  // Binary search tree from keys in insertion order. A key already present is skipped.
  function bstBuild(keys) {
    const T = {};
    let root = null;
    let n = 0;
    keys.forEach((k) => {
      if (root == null) { T.n0 = { id: 'n0', k, l: null, r: null }; root = 'n0'; n = 1; return; }
      let cur = root;
      for (;;) {
        const nd = T[cur];
        if (k === nd.k) return;
        const side = k < nd.k ? 'l' : 'r';
        if (nd[side] == null) {
          const id = 'n' + n;
          n += 1;
          T[id] = { id, k, l: null, r: null };
          nd[side] = id;
          return;
        }
        cur = nd[side];
      }
    });
    return { T, root };
  }
  const bstNodes = (T) => Object.keys(T).map((id) => ({ id, label: String(T[id].k), children: [T[id].l, T[id].r] }));
  // Preorder with null markers: a key, then its left subtree, then its right subtree; an empty subtree is null.
  function preKeys(T, id, out) {
    if (id == null) { out.push(null); return out; }
    out.push(T[id].k);
    preKeys(T, T[id].l, out);
    preKeys(T, T[id].r, out);
    return out;
  }

  // Rooted tree from parent-child edges, or null when the edges are not a tree with that root.
  function rootedTree(edges, root) {
    const names = [root], par = {}, kids = {};
    edges.forEach(([u, v]) => {
      if (!names.includes(u)) names.push(u);
      if (!names.includes(v)) names.push(v);
    });
    names.forEach((x) => { kids[x] = []; });
    for (const [u, v] of edges) {
      if (v === root || par[v] !== undefined) return null;
      par[v] = u;
      kids[u].push(v);
    }
    for (const x of names) {
      let y = x, steps = 0;
      while (y !== root && par[y] !== undefined && steps <= names.length) { y = par[y]; steps += 1; }
      if (y !== root) return null;
    }
    return { names, par, kids };
  }
  function rootedNodes(t, noteOf) {
    return t.names.map((id) => {
      const o = { id, label: id, children: t.kids[id].slice() };
      const note = noteOf ? noteOf(id) : null;
      if (note != null) o.note = note;
      return o;
    });
  }

  /* ---------- binary search tree: search ---------- */
  A.add({
    id: 'bst-search', name: 'Binary search tree search', domain: 'dsa', skill: 'dsa.trees', view: 'tree', family: 'Binary search trees',
    summary: 'Find a key in a binary search tree by starting at the root and comparing. A smaller target can only sit in the left subtree and a larger one only in the right subtree, so each comparison rules out a whole side. The search stops when it finds the key, or when it reaches an empty spot where the key would have to be. In a balanced tree of n keys it takes about log2 n comparisons; in a chain built from sorted keys it can take n.',
    complexity: [['Time', 'O(h), where h is the height (levels on the longest path; a single node is 1 level): O(log n) when balanced, O(n) for a chain'], ['Extra space', 'O(1), iterative']],
    code: ['node = root', 'while node exists:', '  if target = node.key: found, stop', '  if target < node.key: node = node.left', '  else: node = node.right', 'node is empty: target is not in the tree'],
    inputs: [
      { key: 'keys', label: 'Keys, in insertion order', type: 'numbers', default: '50 30 70 20 40 60 80 10 25 35 45', max: 12, int: true, lo: 1, hi: 99 },
      { key: 'target', label: 'Key to search for', type: 'int', default: '45', lo: 0, hi: 99 },
    ],
    presets: [
      { label: 'Miss: the search falls off the tree', values: { target: '38' } },
      { label: 'Found at the root', values: { target: '50' } },
      { label: 'Empty tree', values: { keys: '', target: '5' } },
    ],
    run({ keys, target }) {
      const { T, root } = bstBuild(keys);
      const frames = [], hl = {}, path = [];
      const snap = (line, note) => frames.push({ line, note, root, nodes: bstNodes(T), hl: Object.assign({}, hl), vars: { target } });
      snap(-1, `Search for ${target} in a tree built from ${keys.length} keys (a repeated key is skipped).`);
      if (root == null) {
        snap(5, `The tree is empty, so ${target} is not in it.`);
        return { frames, result: { found: false, path } };
      }
      let cur = root, found = false;
      snap(0, `Start at the root, ${T[root].k}.`);
      for (;;) {
        const nd = T[cur];
        path.push(nd.k);
        clear(hl); hl[cur] = 'active';
        if (target === nd.k) {
          hl[cur] = 'found';
          snap(2, `Is ${target} equal to ${nd.k}? Yes.`);
          snap(-1, `Found ${target} after ${path.length} comparisons.`);
          found = true;
          break;
        }
        snap(2, `Is ${target} equal to ${nd.k}? No.`);
        hl[cur] = 'visited';
        const side = target < nd.k ? 'l' : 'r';
        if (nd[side] == null) {
          hl[cur] = 'miss';
          snap(5, `${target} is ${side === 'l' ? 'smaller' : 'larger'} than ${nd.k}, and there is no child on that side. So ${target} is not in the tree.`);
          break;
        }
        snap(side === 'l' ? 3 : 4, `${target} is ${side === 'l' ? 'smaller' : 'larger'} than ${nd.k}, so go ${side === 'l' ? 'left' : 'right'}.`);
        cur = nd[side];
      }
      return { frames, result: { found, path } };
    },
    gen(r) { return { keys: H.ints(r, Math.floor(r() * 12), 1, 40), target: H.ints(r, 1, 1, 40)[0] }; },
    tests: [
      { input: { keys: [50, 30, 70, 20, 40, 60, 80, 10, 25, 35, 45], target: 45 }, expect: { found: true, path: [50, 30, 40, 45] } },
      { input: { keys: [50, 30, 70, 20, 40, 60, 80], target: 45 }, expect: { found: false, path: [50, 30, 40] } },
      { input: { keys: [], target: 5 }, expect: { found: false, path: [] } },
      { input: { keys: [5, 5, 5], target: 5 }, expect: { found: true, path: [5] } },
    ],
  });

  /* ---------- binary search tree: delete (three cases) ---------- */
  A.add({
    id: 'bst-delete', name: 'Binary search tree delete (three cases)', domain: 'dsa', skill: 'dsa.trees', view: 'tree', family: 'Binary search trees',
    summary: 'Remove a key from a binary search tree while keeping the search rule true. First find the node. A node with no children is simply removed. A node with one child is replaced by that child. A node with two children cannot be removed directly, so it takes the key of its successor (the smallest key on its right side), and that successor, which has no left child, is then removed with the one-child rule. Learn the three cases and the rest is just searching.',
    complexity: [['Time', 'O(h), where h is the height (levels, as in the search above): one search, then at most one walk down for the successor'], ['Extra space', 'O(1), iterative']],
    code: ['find target: start at the root and go left or right by comparing', 'not found (an empty spot was reached): stop, tree unchanged', 'found: count its children', 'two children: successor = smallest key in node.right (go right once, then left while possible)', 'copy the successor key into the node, then delete the successor node', 'no left child: the right child (or nothing) takes the node place', 'only a left child: the left child takes the node place', 'done: the tree is a valid search tree again'],
    inputs: [
      { key: 'keys', label: 'Keys, in insertion order', type: 'numbers', default: '50 30 70 20 40 60 80 35', max: 12, int: true, lo: 1, hi: 99 },
      { key: 'target', label: 'Key to delete', type: 'int', default: '30', lo: 0, hi: 99 },
    ],
    presets: [
      { label: 'Leaf: no children', values: { target: '20' } },
      { label: 'One child', values: { keys: '50 30 70 60', target: '70' } },
      { label: 'Not in the tree', values: { keys: '50 30 70', target: '45' } },
    ],
    run({ keys, target }) {
      const built = bstBuild(keys), T = built.T;
      let root = built.root;
      const frames = [], hl = {};
      const snap = (line, note) => frames.push({ line, note, root, nodes: bstNodes(T), hl: Object.assign({}, hl), vars: { target } });
      const relink = (par, old, neu) => {
        if (par == null) root = neu;
        else if (T[par].l === old) T[par].l = neu;
        else T[par].r = neu;
      };
      snap(-1, `Delete ${target}. First find it, then apply one of the three cases.`);
      let par = null, cur = root;
      while (cur != null && T[cur].k !== target) {
        const nd = T[cur], side = target < nd.k ? 'l' : 'r';
        clear(hl); hl[cur] = 'active';
        snap(0, `${target} is ${side === 'l' ? 'smaller' : 'larger'} than ${nd.k}, so go ${side === 'l' ? 'left' : 'right'}.`);
        par = cur;
        cur = nd[side];
      }
      if (cur == null) {
        clear(hl);
        snap(1, root == null ? `The tree is empty, so ${target} is not in it. Nothing changes.` : `Reached an empty spot: ${target} is not in the tree. Nothing changes.`);
        return { frames, result: { found: false, preorder: preKeys(T, root, []) } };
      }
      const nd = T[cur];
      const kids = (nd.l != null ? 1 : 0) + (nd.r != null ? 1 : 0);
      clear(hl); hl[cur] = 'active';
      snap(2, `Found ${target}. It has ${kids} ${kids === 1 ? 'child' : 'children'}.`);
      if (nd.l != null && nd.r != null) {
        snap(2, 'Two children, so it cannot simply be removed. Use its successor: the smallest key on its right side.');
        let sp = cur, s = nd.r;
        clear(hl); hl[s] = 'compare';
        snap(3, `Go right once, to ${T[s].k}.`);
        while (T[s].l != null) {
          sp = s;
          s = T[s].l;
          clear(hl); hl[sp] = 'visited'; hl[s] = 'compare';
          snap(3, `${T[sp].k} has a left child, so go left, to ${T[s].k}.`);
        }
        const sk = T[s].k;
        clear(hl); hl[s] = 'pivot';
        snap(3, `${sk} has no left child, so ${sk} is the successor.`);
        T[cur].k = sk;
        clear(hl); hl[cur] = 'write';
        snap(4, `Copy ${sk} into the node that held ${target}.`);
        clear(hl); hl[s] = 'removed';
        snap(4, `Now delete the old ${sk} node. It has no left child, so its right child (if any) takes its place.`);
        relink(sp, s, T[s].r);
        delete T[s];
        clear(hl);
        snap(7, 'Done. The tree is a valid search tree again.');
      } else {
        const child = nd.l != null ? nd.l : nd.r;
        clear(hl); hl[cur] = 'removed';
        if (nd.l == null) {
          snap(5, child == null ? `${target} is a leaf, so remove it.` : `${target} has only a right child, so ${T[child].k} takes its place.`);
        } else {
          snap(6, `${target} has only a left child, so ${T[child].k} takes its place.`);
        }
        relink(par, cur, child);
        delete T[cur];
        clear(hl);
        snap(7, 'Done. The tree is a valid search tree again.');
      }
      return { frames, result: { found: true, preorder: preKeys(T, root, []) } };
    },
    gen(r) { return { keys: H.ints(r, Math.floor(r() * 12), 1, 40), target: H.ints(r, 1, 1, 40)[0] }; },
    tests: [
      { input: { keys: [50, 30, 70, 20, 40, 60, 80], target: 30 }, expect: { found: true, preorder: [50, 40, 20, null, null, null, 70, 60, null, null, 80, null, null] } },
      { input: { keys: [50, 30, 70, 20, 40, 60, 80, 35], target: 30 }, expect: { found: true, preorder: [50, 35, 20, null, null, 40, null, null, 70, 60, null, null, 80, null, null] } },
      { input: { keys: [50, 30, 70, 20, 40, 60, 80], target: 20 }, expect: { found: true, preorder: [50, 30, null, 40, null, null, 70, 60, null, null, 80, null, null] } },
      { input: { keys: [50, 30, 70, 60], target: 70 }, expect: { found: true, preorder: [50, 30, null, null, 60, null, null] } },
      { input: { keys: [5], target: 5 }, expect: { found: true, preorder: [null] } },
      { input: { keys: [], target: 5 }, expect: { found: false, preorder: [null] } },
      { input: { keys: [50, 30, 70], target: 45 }, expect: { found: false, preorder: [50, 30, null, null, 70, null, null] } },
    ],
  });

  /* ---------- tree traversals ---------- */
  A.add({
    id: 'tree-traversals', name: 'Tree traversals: pre-, in-, post- and level-order', domain: 'dsa', skill: 'dsa.trees', view: 'tree', family: 'Tree traversal',
    summary: 'A traversal visits every node exactly once, in a fixed order. Preorder visits a node before its children, so it copies the shape of the tree. Inorder visits the left subtree, then the node, then the right subtree, so on a binary search tree the keys come out sorted. Postorder finishes both children before the node, which is the order needed to free a tree safely. Level-order visits the tree row by row from the root, using a queue so that each row is finished before the next one starts.',
    complexity: [['Time', 'O(n): each node is visited once'], ['Extra space', 'O(h) recursion for the depth-first walks (h = height in levels, a single node is 1); O(w) queue for level-order (w = widest row)']],
    code: ['preorder: visit node, then left subtree, then right subtree', 'inorder: left subtree, visit node, right subtree', 'postorder: left subtree, right subtree, then visit node', 'level-order: a queue; visit by depth, left before right', 'done: each walk lists every key exactly once'],
    inputs: [
      { key: 'keys', label: 'Keys, in insertion order', type: 'numbers', default: '50 30 70 20 40 60 80', max: 12, int: true, lo: 1, hi: 99 },
    ],
    presets: [
      { label: 'A chain (sorted input)', values: { keys: '1 2 3 4' } },
      { label: 'Empty tree', values: { keys: '' } },
    ],
    run({ keys }) {
      const { T, root } = bstBuild(keys);
      const orders = { pre: [], ino: [], post: [], lvl: [] };
      const walkPre = (id) => { if (id == null) return; orders.pre.push(id); walkPre(T[id].l); walkPre(T[id].r); };
      const walkIn = (id) => { if (id == null) return; walkIn(T[id].l); orders.ino.push(id); walkIn(T[id].r); };
      const walkPost = (id) => { if (id == null) return; walkPost(T[id].l); walkPost(T[id].r); orders.post.push(id); };
      walkPre(root);
      walkIn(root);
      walkPost(root);
      const queue = root == null ? [] : [root];
      for (let i = 0; i < queue.length; i += 1) {
        const id = queue[i];
        orders.lvl.push(id);
        if (T[id].l != null) queue.push(T[id].l);
        if (T[id].r != null) queue.push(T[id].r);
      }
      const plans = [
        { key: 'preorder', name: 'Preorder', line: 0, ids: orders.pre, why: 'a node is visited before its children' },
        { key: 'inorder', name: 'Inorder', line: 1, ids: orders.ino, why: 'the left subtree comes first, then the node, then the right subtree' },
        { key: 'postorder', name: 'Postorder', line: 2, ids: orders.post, why: 'both children are finished before the node' },
        { key: 'levelorder', name: 'Level-order', line: 3, ids: orders.lvl, why: 'rows are visited top to bottom, left to right' },
      ];
      const result = {}, frames = [], hl = {};
      frames.push({ line: -1, note: root == null ? 'The tree is empty, so every walk is empty.' : 'Four walks over the same tree, one after another.', root, nodes: bstNodes(T), hl: {} });
      plans.forEach((pl) => {
        const seen = [], done = [];
        frames.push({ line: pl.line, note: `${pl.name}: ${pl.why}.`, root, nodes: bstNodes(T), hl: {}, side: [{ label: 'Visit order so far', items: [] }] });
        pl.ids.forEach((id) => {
          clear(hl);
          done.forEach((d) => { hl[d] = 'visited'; });
          hl[id] = 'active';
          seen.push(T[id].k);
          done.push(id);
          frames.push({ line: pl.line, note: `Visit ${T[id].k}.`, root, nodes: bstNodes(T), hl: Object.assign({}, hl), side: [{ label: 'Visit order so far', items: seen.slice() }] });
        });
        result[pl.key] = seen.slice();
      });
      frames.push({ line: 4, note: `Done. Each walk lists all ${Object.keys(T).length} keys once.`, root, nodes: bstNodes(T), hl: {} });
      return { frames, result };
    },
    gen(r) { return { keys: H.ints(r, Math.floor(r() * 10), 1, 40) }; },
    tests: [
      { input: { keys: [50, 30, 70, 20, 40, 60, 80] }, expect: { preorder: [50, 30, 20, 40, 70, 60, 80], inorder: [20, 30, 40, 50, 60, 70, 80], postorder: [20, 40, 30, 60, 80, 70, 50], levelorder: [50, 30, 70, 20, 40, 60, 80] } },
      { input: { keys: [] }, expect: { preorder: [], inorder: [], postorder: [], levelorder: [] } },
      { input: { keys: [1, 2, 3] }, expect: { preorder: [1, 2, 3], inorder: [1, 2, 3], postorder: [3, 2, 1], levelorder: [1, 2, 3] } },
      { input: { keys: [5, 5] }, expect: { preorder: [5], inorder: [5], postorder: [5], levelorder: [5] } },
    ],
  });

  /* ---------- AVL tree ---------- */
  function avlH(T, id) { return id == null ? 0 : T[id].h; }
  function avlBal(T, id) { return avlH(T, T[id].l) - avlH(T, T[id].r); }
  function avlFix(T, id) { T[id].h = 1 + Math.max(avlH(T, T[id].l), avlH(T, T[id].r)); }
  // Right rotation at y: its left child x comes up. Returns the new top of this part.
  function avlRotR(T, y) { const x = T[y].l; T[y].l = T[x].r; T[x].r = y; avlFix(T, y); avlFix(T, x); return x; }
  // Left rotation at x: its right child y comes up. Returns the new top of this part.
  function avlRotL(T, x) { const y = T[x].r; T[x].r = T[y].l; T[y].l = x; avlFix(T, x); avlFix(T, y); return y; }
  function avlNodes(T, notes) {
    return Object.keys(T).map((id) => {
      const o = { id, label: String(T[id].k), children: [T[id].l, T[id].r] };
      if (notes) { const b = avlBal(T, id); o.note = `h ${T[id].h}, bal ${b > 0 ? '+' : ''}${b}`; }
      return o;
    });
  }
  function avlPre(T, id, out) {
    if (id == null) { out.push(null); return out; }
    out.push([T[id].k, T[id].h]);
    avlPre(T, T[id].l, out);
    avlPre(T, T[id].r, out);
    return out;
  }

  A.add({
    id: 'avl-insert', name: 'AVL tree insert with rotations', domain: 'dsa', skill: 'dsa.trees', view: 'tree', family: 'Balanced trees',
    summary: 'An AVL tree is a binary search tree that stays balanced: at every node, the heights of the left and right subtrees differ by at most 1. Heights here are counted in nodes: an empty tree has height 0 and a single leaf has height 1. Insert the key as in a plain search tree, then walk back up to the root, updating each height. If a node\'s balance (left height minus right height) reaches +2 or -2, rotate there. Two shapes need one rotation (LL and RR, the straight cases); two shapes need two (LR and RL, the bent cases). Rotations keep the search order, so the tree stays a valid search tree.',
    complexity: [['Time per insert', 'O(log n): one walk down and one walk up'], ['Extra space', 'O(log n) for the path of ancestors'], ['Height bound', 'about 1.44 log2 n levels (height counted in nodes, as above)']],
    code: ['for each key k:', '  if the tree is empty: k becomes the root (height 1)', '  go down from the root and hang k as a leaf (skip it if present)', '  walk back up: update each height and balance = height(left) - height(right)', '  at a balance of +2 or -2: rotate (LL, LR, RR or RL)', 'done: every balance is -1, 0 or +1'],
    inputs: [
      { key: 'keys', label: 'Keys, in insertion order', type: 'numbers', default: '10 20 30 40 50 25', max: 12, int: true, lo: 1, hi: 99 },
    ],
    presets: [
      { label: 'Left-right (bent) case', values: { keys: '30 10 20' } },
      { label: 'Right-left (bent) case', values: { keys: '10 30 20' } },
      { label: 'Sorted input', values: { keys: '1 2 3 4 5 6 7' } },
    ],
    run({ keys }) {
      const T = {}, S = { root: null }, hl = {}, frames = [];
      let n = 0, showNotes = false;
      const snap = (line, note) => frames.push({ line, note, root: S.root, nodes: avlNodes(T, showNotes), hl: Object.assign({}, hl) });
      snap(-1, keys.length ? `Insert ${keys.length} keys, keeping every balance between -1 and +1.` : 'No keys to insert.');
      for (const k of keys) {
        clear(hl);
        showNotes = false;
        if (S.root == null) {
          const id = 'n' + n;
          n += 1;
          T[id] = { id, k, l: null, r: null, h: 1 };
          S.root = id;
          hl[id] = 'write';
          snap(1, `The tree is empty, so ${k} becomes the root (height 1).`);
          continue;
        }
        const path = [];
        let cur = S.root, dup = false;
        snap(2, `Insert ${k}: start at the root, ${T[cur].k}.`);
        for (;;) {
          const nd = T[cur];
          if (k === nd.k) {
            dup = true;
            clear(hl); hl[cur] = 'found';
            snap(2, `${k} is already in the tree: skip it.`);
            break;
          }
          const side = k < nd.k ? 'l' : 'r';
          path.push(cur);
          clear(hl); hl[cur] = 'compare';
          if (nd[side] == null) {
            const id = 'n' + n;
            n += 1;
            T[id] = { id, k, l: null, r: null, h: 1 };
            nd[side] = id;
            clear(hl); hl[id] = 'write';
            snap(2, `${k} ${side === 'l' ? '<' : '>'} ${nd.k}, and that spot is empty. Hang ${k} there as a leaf.`);
            break;
          }
          snap(2, `${k} ${side === 'l' ? '<' : '>'} ${nd.k}: go ${side === 'l' ? 'left' : 'right'}.`);
          cur = nd[side];
        }
        if (dup) continue;
        showNotes = true;
        for (let i = path.length - 1; i >= 0; i -= 1) {
          const x = path[i];
          avlFix(T, x);
          const bal = avlBal(T, x);
          clear(hl); hl[x] = Math.abs(bal) > 1 ? 'pivot' : 'active';
          snap(3, `Height of ${T[x].k} is now ${T[x].h}. Balance = ${avlH(T, T[x].l)} - ${avlH(T, T[x].r)} = ${bal}.`);
          if (Math.abs(bal) > 1) {
            let sub, kind;
            if (bal > 1) {
              const l = T[x].l;
              if (k < T[l].k) { kind = 'LL'; sub = avlRotR(T, x); }
              else { kind = 'LR'; T[x].l = avlRotL(T, l); sub = avlRotR(T, x); }
            } else {
              const r = T[x].r;
              if (k > T[r].k) { kind = 'RR'; sub = avlRotL(T, x); }
              else { kind = 'RL'; T[x].r = avlRotR(T, r); sub = avlRotL(T, x); }
            }
            if (i === 0) S.root = sub;
            else {
              const p = T[path[i - 1]];
              if (p.l === x) p.l = sub; else p.r = sub;
            }
            clear(hl); hl[sub] = 'final';
            snap(4, `${kind} case at ${T[x].k}: ${kind === 'LL' ? 'the new key is on the outer side of the left subtree, so one right rotation fixes it' : kind === 'RR' ? 'the new key is on the outer side of the right subtree, so one left rotation fixes it' : kind === 'LR' ? 'the new key is on the inner side of the left subtree, so first rotate the left child, then rotate here' : 'the new key is on the inner side of the right subtree, so first rotate the right child, then rotate here'}. ${T[sub].k} moves to the top of this part. Heights are updated.`);
          }
        }
        clear(hl);
        snap(5, `${k} is in. Every balance is -1, 0 or +1 again.`);
      }
      clear(hl);
      showNotes = true;
      snap(5, S.root == null ? 'Done: the tree is empty.' : 'Done: a valid AVL tree.');
      return { frames, result: avlPre(T, S.root, []) };
    },
    gen(r) { return { keys: H.ints(r, Math.floor(r() * 10), 1, 40) }; },
    tests: [
      { input: { keys: [30, 20, 10] }, expect: [[20, 2], [10, 1], null, null, [30, 1], null, null] },
      { input: { keys: [30, 10, 20] }, expect: [[20, 2], [10, 1], null, null, [30, 1], null, null] },
      { input: { keys: [10, 30, 20] }, expect: [[20, 2], [10, 1], null, null, [30, 1], null, null] },
      { input: { keys: [1, 2, 3, 4] }, expect: [[2, 3], [1, 1], null, null, [3, 2], null, [4, 1], null, null] },
      { input: { keys: [10, 20, 30, 40, 50, 25] }, expect: [[30, 3], [20, 2], [10, 1], null, null, [25, 1], null, null, [40, 2], null, [50, 1], null, null] },
      { input: { keys: [] }, expect: [null] },
    ],
  });

  /* ---------- red-black tree ---------- */
  function rbRotL(S, T, x) {
    const y = T[x].r;
    T[x].r = T[y].l;
    if (T[y].l != null) T[T[y].l].p = x;
    T[y].p = T[x].p;
    if (T[x].p == null) S.root = y;
    else if (T[T[x].p].l === x) T[T[x].p].l = y;
    else T[T[x].p].r = y;
    T[y].l = x;
    T[x].p = y;
  }
  function rbRotR(S, T, x) {
    const y = T[x].l;
    T[x].l = T[y].r;
    if (T[y].r != null) T[T[y].r].p = x;
    T[y].p = T[x].p;
    if (T[x].p == null) S.root = y;
    else if (T[T[x].p].l === x) T[T[x].p].l = y;
    else T[T[x].p].r = y;
    T[y].r = x;
    T[x].p = y;
  }
  const rbNodes = (T) => Object.keys(T).map((id) => ({ id, label: String(T[id].k), color: T[id].c, children: [T[id].l, T[id].r] }));
  function rbPre(T, id, out) {
    if (id == null) { out.push(null); return out; }
    out.push([T[id].k, T[id].c]);
    rbPre(T, T[id].l, out);
    rbPre(T, T[id].r, out);
    return out;
  }

  A.add({
    id: 'red-black-insert', name: 'Red-black tree insert', domain: 'dsa', skill: 'dsa.trees', view: 'tree', family: 'Balanced trees',
    summary: 'A red-black tree is a binary search tree whose nodes are coloured red or black. Three rules keep it balanced: the root is black, a red node never has a red child, and every path from a node down to an empty spot has the same number of black nodes (empty spots count as black). A new node is inserted as a red leaf. If its parent is red too, the two reds form a red clash to fix. The uncle is the parent\'s sibling. When the uncle is red, recolour; when the uncle is black, rotate once or twice and recolour. The height, counted in edges from the root down to an empty spot, never gets more than about twice that of a perfectly balanced tree.',
    complexity: [['Time per insert', 'O(log n)'], ['Rotations per insert', 'at most 2'], ['Height bound', 'at most 2 log2(n + 1), with height counted in edges (root to empty spot)']],
    code: ['descend from the root as in a BST; a repeated key is skipped', 'attach the new key as a red leaf', 'while the parent is red (a red clash: a red node with a red parent):', '  case 1, uncle red: recolour parent and uncle black, grandparent red; continue there', '  case 2, new node is an inner child: rotate at the parent to straighten the bend', '  case 3, straight line: recolour parent black, grandparent red; rotate at the grandparent', 'colour the root black'],
    inputs: [
      { key: 'keys', label: 'Keys, in insertion order', type: 'numbers', default: '10 20 30 15 25 5 1', max: 12, int: true, lo: 1, hi: 99 },
    ],
    presets: [
      { label: 'Straight line: one rotation', values: { keys: '10 20 30' } },
      { label: 'Bent: two rotations', values: { keys: '10 20 15' } },
      { label: 'Recolouring case', values: { keys: '10 5 15 1' } },
    ],
    run({ keys }) {
      const T = {}, S = { root: null }, hl = {}, frames = [];
      let n = 0;
      const snap = (line, note) => frames.push({ line, note, root: S.root, nodes: rbNodes(T), hl: Object.assign({}, hl) });
      snap(-1, keys.length ? `Insert ${keys.length} keys into a red-black tree.` : 'No keys to insert.');
      for (const k of keys) {
        clear(hl);
        if (S.root == null) {
          const id = 'n' + n;
          n += 1;
          T[id] = { id, k, c: 'black', l: null, r: null, p: null };
          S.root = id;
          hl[id] = 'write';
          snap(6, `The tree is empty, so ${k} becomes the root. The root is always black.`);
          continue;
        }
        let cur = S.root, z = null, dup = false;
        snap(0, `Insert ${k}: start at the root, ${T[cur].k}.`);
        for (;;) {
          const nd = T[cur];
          if (k === nd.k) {
            dup = true;
            clear(hl); hl[cur] = 'found';
            snap(0, `${k} is already in the tree: skip it.`);
            break;
          }
          const side = k < nd.k ? 'l' : 'r';
          clear(hl); hl[cur] = 'compare';
          if (nd[side] == null) {
            const id = 'n' + n;
            n += 1;
            T[id] = { id, k, c: 'red', l: null, r: null, p: cur };
            nd[side] = id;
            z = id;
            clear(hl); hl[id] = 'write';
            snap(1, `${k} ${side === 'l' ? '<' : '>'} ${nd.k}, and that spot is empty. Hang ${k} there as a red leaf.`);
            break;
          }
          snap(0, `${k} ${side === 'l' ? '<' : '>'} ${nd.k}: go ${side === 'l' ? 'left' : 'right'}.`);
          cur = nd[side];
        }
        if (dup) continue;
        while (T[z].p != null && T[T[z].p].c === 'red') {
          const p = T[z].p, g = T[p].p;
          const pLeft = T[g].l === p;
          const u = pLeft ? T[g].r : T[g].l;
          if (u != null && T[u].c === 'red') {
            T[p].c = 'black'; T[u].c = 'black'; T[g].c = 'red';
            clear(hl); hl[p] = 'done'; hl[u] = 'done'; hl[g] = 'pivot';
            snap(3, `${T[p].k} and its uncle ${T[u].k} (the parent's sibling) are both red. Colour them black and ${T[g].k} red, which fixes this level. ${T[g].k} may now clash with its own parent, so the clash moves up to ${T[g].k}.`);
            z = g;
            continue;
          }
          const inner = pLeft ? T[p].r === z : T[p].l === z;
          if (inner) {
            const pk = T[p].k;
            if (pLeft) rbRotL(S, T, p); else rbRotR(S, T, p);
            z = p;
            clear(hl); hl[z] = 'pivot';
            snap(4, `${k} sits on the inside of the bend (the inner child). Rotate at ${pk} to straighten the bend into a line, so one more rotation can fix it.`);
          }
          const par2 = T[z].p, gr = T[par2].p;
          T[par2].c = 'black'; T[gr].c = 'red';
          if (pLeft) rbRotR(S, T, gr); else rbRotL(S, T, gr);
          clear(hl); hl[par2] = 'final'; hl[gr] = 'pivot';
          snap(5, `Colour ${T[par2].k} black and ${T[gr].k} red, then rotate at ${T[gr].k}. ${T[par2].k} moves to the top of this part.`);
        }
        T[S.root].c = 'black';
        clear(hl); hl[S.root] = 'final';
        snap(6, `The root ${T[S.root].k} is black.`);
      }
      clear(hl);
      snap(6, S.root == null ? 'Done: the tree is empty.' : 'Done. Every path from the root to an empty spot has the same number of black nodes.');
      return { frames, result: rbPre(T, S.root, []) };
    },
    gen(r) { return { keys: H.ints(r, Math.floor(r() * 10), 1, 40) }; },
    tests: [
      { input: { keys: [10, 20, 30] }, expect: [[20, 'black'], [10, 'red'], null, null, [30, 'red'], null, null] },
      { input: { keys: [30, 20, 10] }, expect: [[20, 'black'], [10, 'red'], null, null, [30, 'red'], null, null] },
      { input: { keys: [10, 20, 15] }, expect: [[15, 'black'], [10, 'red'], null, null, [20, 'red'], null, null] },
      { input: { keys: [10, 5, 15, 1] }, expect: [[10, 'black'], [5, 'black'], [1, 'red'], null, null, null, [15, 'black'], null, null] },
      { input: { keys: [10, 20, 30, 15, 25, 5, 1] }, expect: [[20, 'black'], [10, 'red'], [5, 'black'], [1, 'red'], null, null, null, [15, 'black'], null, null, [30, 'black'], [25, 'red'], null, null, null] },
      { input: { keys: [] }, expect: [null] },
    ],
  });

  /* ---------- B-tree ---------- */
  function btNodes(N) {
    return Object.keys(N).map((id) => ({ id, label: N[id].keys.join(' | '), children: N[id].children.slice() }));
  }
  function btList(N, id, out) {
    const nd = N[id];
    out.push([nd.keys.slice(), nd.children.length]);
    nd.children.forEach((c) => btList(N, c, out));
    return out;
  }

  A.add({
    id: 'b-tree-insert', name: 'B-tree insert (with splits)', domain: 'dsa', skill: 'dsa.trees', view: 'tree', family: 'Balanced trees',
    summary: 'A B-tree is a balanced search tree with many keys in each node, built for disks where reading one node is expensive. With order m (the most children a node may have), a node holds at most m - 1 keys and every leaf is at the same depth. Insert into a leaf in sorted order. If the leaf now holds m keys, split it: the middle key moves up into the parent, and the keys on each side become two nodes. A split can push up to the root, and then the tree grows by one level at the top, so it stays balanced.',
    complexity: [['Time per insert', 'O(log n) node visits; each node scan costs O(order)'], ['Extra space', 'O(order) per node'], ['Height', 'grows only when the root splits']],
    code: ['descend to a leaf: at each node, a repeated key is skipped; else go to child i (i = keys smaller than k)', 'insert k into the leaf in sorted order', 'while a node holds more than order - 1 keys (overflow):', '  split at median = keys[floor(order / 2)]; the median moves up', '  insert the median into the parent, between the two halves (a new root if none)', 'done: every leaf is at the same depth'],
    inputs: [
      { key: 'order', label: 'Order m (max children per node)', type: 'int', default: '3', lo: 3, hi: 5 },
      { key: 'keys', label: 'Keys, in insertion order', type: 'numbers', default: '10 20 5 6 12 30 7 17', max: 12, int: true, lo: 1, hi: 99 },
    ],
    presets: [
      { label: 'Order 4: a split keeps 1 and 2 on the left', values: { order: '4', keys: '1 2 3 4' } },
      { label: 'Order 5: the middle key of five', values: { order: '5', keys: '1 2 3 4 5' } },
    ],
    run({ order, keys }) {
      const N = {}, S = { root: null }, hl = {}, frames = [];
      let n = 0;
      const snap = (line, note) => frames.push({ line, note, root: S.root, nodes: btNodes(N), hl: Object.assign({}, hl) });
      const mid = Math.floor(order / 2);
      snap(-1, `Insert ${keys.length} keys into a B-tree of order ${order}: a node holds at most ${order - 1} keys.`);
      for (const k of keys) {
        clear(hl);
        if (S.root == null) {
          const id = 'n' + n;
          n += 1;
          N[id] = { id, keys: [k], children: [] };
          S.root = id;
          hl[id] = 'write';
          snap(1, `The tree is empty, so ${k} makes a root leaf.`);
          continue;
        }
        const path = [];
        let cur = S.root, dup = false;
        for (;;) {
          const nd = N[cur];
          path.push(cur);
          clear(hl); hl[cur] = 'compare';
          if (nd.keys.includes(k)) {
            dup = true;
            hl[cur] = 'found';
            snap(0, `${k} is already in this node: skip it.`);
            break;
          }
          if (nd.children.length === 0) break;
          const i = nd.keys.filter((x) => x < k).length;
          snap(0, `Keys here are ${nd.keys.join(', ')}. ${k} is bigger than ${i} of these keys, so it goes down into child ${i}.`);
          cur = nd.children[i];
        }
        if (dup) continue;
        const leaf = N[cur];
        const at = leaf.keys.filter((x) => x < k).length;
        leaf.keys.splice(at, 0, k);
        clear(hl); hl[cur] = 'write';
        snap(1, `Put ${k} into the leaf in sorted order: ${leaf.keys.join(', ')}.`);
        let idx = path.length - 1;
        while (N[path[idx]].keys.length > order - 1) {
          const x = path[idx], nd = N[x], med = nd.keys[mid];
          clear(hl); hl[x] = 'miss';
          snap(2, `${nd.keys.length} keys is more than the limit of ${order - 1}, so this node overflows.`);
          const rid = 'n' + n;
          n += 1;
          N[rid] = { id: rid, keys: nd.keys.slice(mid + 1), children: nd.children.slice(mid + 1) };
          nd.keys = nd.keys.slice(0, mid);
          nd.children = nd.children.slice(0, mid + 1);
          clear(hl); hl[x] = 'visited'; hl[rid] = 'write';
          snap(3, `Split: the median ${med} (position ${mid}, counting from 0) moves up. The left node keeps ${nd.keys.join(', ')}; the right node gets ${N[rid].keys.join(', ')}.`);
          if (idx === 0) {
            const nid = 'n' + n;
            n += 1;
            N[nid] = { id: nid, keys: [med], children: [x, rid] };
            S.root = nid;
            clear(hl); hl[nid] = 'final';
            snap(4, `${med} is the only key of a new root: the tree grows one level.`);
            break;
          }
          const parent = N[path[idx - 1]];
          const ci = parent.children.indexOf(x);
          parent.keys.splice(ci, 0, med);
          parent.children.splice(ci + 1, 0, rid);
          clear(hl); hl[path[idx - 1]] = 'final';
          snap(4, `${med} moves up into the parent, which now has keys ${parent.keys.join(', ')}.`);
          idx -= 1;
        }
        clear(hl);
        snap(5, `Insert of ${k} finished. Every leaf is still at the same depth.`);
      }
      clear(hl);
      snap(5, S.root == null ? 'Done: the tree is empty.' : 'Done: a valid B-tree.');
      return { frames, result: S.root == null ? [] : btList(N, S.root, []) };
    },
    gen(r) { return { order: 3 + Math.floor(r() * 3), keys: H.ints(r, Math.floor(r() * 10), 1, 40) }; },
    tests: [
      { input: { order: 3, keys: [10, 20, 5, 6, 12, 30, 7, 17] }, expect: [[[10], 2], [[6], 2], [[5], 0], [[7], 0], [[20], 2], [[12, 17], 0], [[30], 0]] },
      { input: { order: 3, keys: [1, 2, 3] }, expect: [[[2], 2], [[1], 0], [[3], 0]] },
      { input: { order: 4, keys: [1, 2, 3, 4] }, expect: [[[3], 2], [[1, 2], 0], [[4], 0]] },
      { input: { order: 5, keys: [1, 2, 3, 4, 5] }, expect: [[[3], 2], [[1, 2], 0], [[4, 5], 0]] },
      { input: { order: 3, keys: [5] }, expect: [[[5], 0]] },
      { input: { order: 3, keys: [] }, expect: [] },
    ],
  });

  /* ---------- segment tree ---------- */
  function segBuild(S, vals, lo, hi) {
    const id = lo + '-' + hi;
    const nd = { id, lo, hi, sum: 0, l: null, r: null };
    S[id] = nd;
    if (lo === hi) { nd.sum = vals[lo]; return id; }
    const mid = Math.floor((lo + hi) / 2);
    nd.l = segBuild(S, vals, lo, mid);
    nd.r = segBuild(S, vals, mid + 1, hi);
    nd.sum = S[nd.l].sum + S[nd.r].sum;
    return id;
  }
  const segNodes = (S) => Object.keys(S).map((id) => ({ id, label: `[${S[id].lo},${S[id].hi}] ${S[id].sum}`, children: [S[id].l, S[id].r] }));

  A.add({
    id: 'segment-tree', name: 'Segment tree: range sum and point update', domain: 'dsa', skill: 'dsa.trees', view: 'tree', family: 'Range queries',
    summary: 'A segment tree stores a sum for each range of an array, arranged as a binary tree. The root covers the whole array, and each node splits its range into two halves, one per child. To find a range sum, visit only the nodes needed to cover the query: a node fully inside the range gives its stored sum, a node fully outside gives 0, and a partly overlapping node asks both children. A point update changes one leaf and recomputes the sums on the path back up to the root. Both operations take O(log n) time, so the array can change between queries.',
    complexity: [['Build', 'O(n)'], ['Range sum', 'O(log n)'], ['Point update', 'O(log n)'], ['Extra space', 'O(n): about 2n nodes']],
    code: ['build: a node covering [lo, hi] stores the sum of its two halves', 'query(node): if node is outside [from, to], return 0', '  if node is fully inside [from, to], return node.sum', '  otherwise return query(left child) + query(right child)', 'update(leaf): set its sum to the new value', 'update(node): update the child holding pos, then sum = left.sum + right.sum', 'done: report the range sum before and after the update'],
    inputs: [
      { key: 'values', label: 'Values (positions 0, 1, 2, …)', type: 'numbers', default: '2 5 1 4 9 3', min: 1, max: 8, int: true, lo: -20, hi: 50 },
      { key: 'from', label: 'Range start (position, 0-based)', type: 'int', default: '1', lo: 0, hi: 7 },
      { key: 'to', label: 'Range end (inclusive)', type: 'int', default: '4', lo: 0, hi: 7 },
      { key: 'pos', label: 'Position to set', type: 'int', default: '2', lo: 0, hi: 7 },
      { key: 'val', label: 'New value', type: 'int', default: '6', lo: -20, hi: 50 },
    ],
    presets: [
      { label: 'Single value', values: { values: '7', from: '0', to: '0', pos: '0', val: '-3' } },
      { label: 'Whole array', values: { from: '0', to: '5', pos: '5', val: '0' } },
      { label: 'Invalid range (from > to)', values: { from: '3', to: '1' } },
    ],
    run({ values, from, to, pos, val }) {
      const n = values.length, S = {}, hl = {}, frames = [];
      let rootId = null;
      const snap = (line, note) => frames.push({ line, note, root: rootId, nodes: segNodes(S), hl: Object.assign({}, hl) });
      snap(-1, `Sum the values from position ${from} to ${to}, then set position ${pos} to ${val}.`);
      if (n === 0 || from < 0 || from > to || to >= n || pos < 0 || pos >= n) {
        snap(-1, 'These numbers do not fit the array: we need 0 <= from <= to < n and 0 <= pos < n. No answer.');
        return { frames, result: null };
      }
      rootId = segBuild(S, values, 0, n - 1);
      snap(0, `The tree is built. The root covers [0,${n - 1}] and stores ${S[rootId].sum}.`);
      const q = (id) => {
        const nd = S[id];
        if (nd.hi < from || nd.lo > to) {
          hl[id] = 'miss';
          snap(1, `[${nd.lo},${nd.hi}] is outside [${from},${to}], so it adds 0.`);
          return 0;
        }
        if (nd.lo >= from && nd.hi <= to) {
          hl[id] = 'hit';
          snap(2, `[${nd.lo},${nd.hi}] lies inside [${from},${to}]: take its stored sum ${nd.sum}.`);
          return nd.sum;
        }
        hl[id] = 'visited';
        snap(3, `[${nd.lo},${nd.hi}] only partly overlaps [${from},${to}], so ask both halves.`);
        return q(nd.l) + q(nd.r);
      };
      const before = q(rootId);
      snap(3, `Range sum before the update: ${before}.`);
      clear(hl);
      const upd = (id) => {
        const nd = S[id];
        if (nd.lo === nd.hi) {
          nd.sum = val;
          hl[id] = 'write';
          snap(4, `Leaf [${pos}] is set to ${val}.`);
          return;
        }
        const mid = Math.floor((nd.lo + nd.hi) / 2);
        upd(pos <= mid ? nd.l : nd.r);
        nd.sum = S[nd.l].sum + S[nd.r].sum;
        hl[id] = 'write';
        snap(5, `Recompute [${nd.lo},${nd.hi}] = ${S[nd.l].sum} + ${S[nd.r].sum} = ${nd.sum}.`);
      };
      upd(rootId);
      clear(hl);
      const after = q(rootId);
      snap(6, `Done. The range sum was ${before} and is now ${after}.`);
      return { frames, result: { before, after } };
    },
    gen(r) {
      const n = 1 + Math.floor(r() * 8), values = H.ints(r, n, -9, 20), from = Math.floor(r() * n);
      return { values, from, to: from + Math.floor(r() * (n - from)), pos: Math.floor(r() * n), val: H.ints(r, 1, -9, 20)[0] };
    },
    tests: [
      { input: { values: [2, 5, 1, 4, 9, 3], from: 1, to: 4, pos: 2, val: 6 }, expect: { before: 19, after: 24 } },
      { input: { values: [5], from: 0, to: 0, pos: 0, val: 9 }, expect: { before: 5, after: 9 } },
      { input: { values: [1, 2, 3, 4], from: 0, to: 3, pos: 2, val: 10 }, expect: { before: 10, after: 17 } },
      { input: { values: [1, 2, 3, 4], from: 1, to: 2, pos: 0, val: 0 }, expect: { before: 5, after: 5 } },
      { input: { values: [1, 2], from: 1, to: 0, pos: 0, val: 0 }, expect: null },
    ],
  });

  /* ---------- Fenwick (binary indexed) tree ---------- */
  A.add({
    id: 'fenwick-tree', name: 'Fenwick (binary indexed) tree', domain: 'dsa', skill: 'dsa.trees', view: 'array', family: 'Range queries',
    summary: 'A Fenwick tree, also called a binary indexed tree, keeps partial sums in a flat array of cells numbered from 1. Cell i covers the block of positions that ends at i and has length equal to the lowest set bit of i. To add a value at a position, step up: add to the cell, then move to i plus its lowest set bit, and repeat. To read a prefix sum, step down: add the cell, then move to i minus its lowest set bit. Both take about log n steps. This lab uses it for range sums with point additions.',
    complexity: [['Point add', 'O(log n)'], ['Prefix sum', 'O(log n)'], ['Build by repeated adds', 'O(n log n)'], ['Extra space', 'O(n): one cell per position']],
    code: ['n = number of values; tree cells 1..n start at 0', 'add(p, d): for i = p; i <= n; i += lowest set bit of i: tree[i] += d', 'prefix(p): sum of the first p values: for i = p; i > 0; i -= lowest set bit of i: sum += tree[i]', 'build: add each value at its position', 'update: add delta at position pos', 'range sum [from, to] = prefix(to + 1) - prefix(from)', 'done: report the sums and the final tree'],
    inputs: [
      { key: 'values', label: 'Values (positions 0, 1, 2, …)', type: 'numbers', default: '3 2 -1 6 5 4', min: 1, max: 8, int: true, lo: -20, hi: 50 },
      { key: 'pos', label: 'Position to add to (0-based)', type: 'int', default: '2', lo: 0, hi: 7 },
      { key: 'delta', label: 'Amount to add', type: 'int', default: '3', lo: -20, hi: 20 },
      { key: 'from', label: 'Range start (0-based)', type: 'int', default: '1', lo: 0, hi: 7 },
      { key: 'to', label: 'Range end (inclusive)', type: 'int', default: '4', lo: 0, hi: 7 },
    ],
    presets: [
      { label: 'Eight values, add at the last one', values: { values: '1 2 3 4 5 6 7 8', pos: '7', delta: '1', from: '0', to: '7' } },
      { label: 'Invalid range (from > to)', values: { from: '3', to: '1' } },
    ],
    run({ values, pos, delta, from, to }) {
      const n = values.length, frames = [], t = [];
      for (let i = 0; i <= n; i += 1) t.push(0);
      const vals = values.slice();
      const hlVal = {}, hlTree = {};
      const snap = (line, note) => frames.push({
        line, note,
        rows: [
          { label: 'position', cells: Array.from({ length: n }, (_, i) => i + 1), idx: false },
          { label: 'value', cells: vals.slice(), hl: Object.assign({}, hlVal), idx: false },
          { label: 'tree cell', cells: t.slice(1), hl: Object.assign({}, hlTree), idx: false },
        ],
      });
      snap(-1, `Build a Fenwick tree over ${n} values, then add ${delta} at position ${pos} (0-based) and sum the range ${from} to ${to}.`);
      if (from < 0 || from > to || to >= n || pos < 0 || pos >= n) {
        snap(-1, 'These numbers do not fit the array: we need 0 <= from <= to < n and 0 <= pos < n. No answer.');
        return { frames, result: null };
      }
      const addAt = (p, d) => {
        let i = p;
        while (i <= n) {
          t[i] += d;
          clear(hlTree); hlTree[i - 1] = 'write';
          snap(1, `Add ${d} to tree cell ${i}. Next cell: ${i} + ${i & -i} = ${i + (i & -i)}.`);
          i += i & -i;
        }
        clear(hlTree);
      };
      const prefix = (p) => {
        let s = 0, i = p;
        clear(hlTree);
        while (i > 0) {
          s += t[i];
          hlTree[i - 1] = 'hit';
          snap(2, `Read cell ${i}, which covers positions ${i - (i & -i) + 1} to ${i}: add ${t[i]}, running sum ${s}.`);
          i -= i & -i;
        }
        return s;
      };
      for (let idx = 0; idx < n; idx += 1) {
        clear(hlVal); hlVal[idx] = 'compare';
        snap(3, `Build: add value ${vals[idx]} (value index ${idx}) at tree position ${idx + 1}.`);
        addAt(idx + 1, vals[idx]);
      }
      clear(hlVal);
      for (let idx = from; idx <= to; idx += 1) hlVal[idx] = 'pivot';
      snap(5, `Range sum [${from}, ${to}] = prefix(${to + 1}) - prefix(${from}).`);
      const before = prefix(to + 1) - prefix(from);
      clear(hlTree); clear(hlVal);
      hlVal[pos] = 'write';
      vals[pos] += delta;
      snap(4, `Update: value index ${pos} changes by ${delta} to ${vals[pos]}.`);
      addAt(pos + 1, delta);
      clear(hlVal); for (let idx = from; idx <= to; idx += 1) hlVal[idx] = 'pivot';
      snap(5, `Range sum [${from}, ${to}] = prefix(${to + 1}) - prefix(${from}) after the update.`);
      const after = prefix(to + 1) - prefix(from);
      clear(hlTree); clear(hlVal);
      snap(6, `Done. The range sum was ${before} and is now ${after}.`);
      return { frames, result: { before, after, tree: t.slice(1) } };
    },
    gen(r) {
      const n = 1 + Math.floor(r() * 8), values = H.ints(r, n, -9, 20), from = Math.floor(r() * n);
      return { values, pos: Math.floor(r() * n), delta: H.ints(r, 1, -5, 5)[0], from, to: from + Math.floor(r() * (n - from)) };
    },
    tests: [
      { input: { values: [3, 2, -1, 6, 5, 4], pos: 2, delta: 3, from: 1, to: 4 }, expect: { before: 12, after: 15, tree: [3, 5, 2, 13, 5, 9] } },
      { input: { values: [5], pos: 0, delta: -2, from: 0, to: 0 }, expect: { before: 5, after: 3, tree: [3] } },
      { input: { values: [1, 2, 3, 4], pos: 3, delta: 10, from: 2, to: 3 }, expect: { before: 7, after: 17, tree: [1, 3, 3, 20] } },
      { input: { values: [4, 4, 4], pos: 1, delta: 0, from: 0, to: 2 }, expect: { before: 12, after: 12, tree: [4, 8, 4] } },
      { input: { values: [1, 2], pos: 0, delta: 1, from: 1, to: 0 }, expect: null },
    ],
  });

  /* ---------- lowest common ancestor ---------- */
  A.add({
    id: 'lca', name: 'Lowest common ancestor', domain: 'dsa', skill: 'dsa.trees', view: 'tree', family: 'Tree properties',
    summary: 'The lowest common ancestor (LCA) of two nodes in a rooted tree is the deepest node that is an ancestor of both. A node counts as its own ancestor. Give each node a depth, the number of edges from the root, by climbing parent links to the root. Lift the deeper node up until both are at the same depth. Then move both up one step at a time until they are the same node. That node is the answer. Once the depths are known, the walk takes time proportional to the depth, not to the size of the tree.',
    complexity: [['Time', 'O(n) to read the tree and find depths; O(depth) for the walk'], ['Extra space', 'O(n) for parents and depths']],
    code: ['parent[child] = parent for every edge; the root has no parent', 'depth(x): climb parents to the root, counting the steps', 'lift the deeper of a and b up until both have the same depth', 'while a is not b: move both up one level', 'done: a is the lowest common ancestor'],
    inputs: [
      { key: 'edges', label: 'Tree edges as parent-child, e.g. "A-B, A-C"', type: 'edges', default: 'A-B, A-C, B-D, B-E, C-F', max: 30 },
      { key: 'root', label: 'Root', type: 'text', default: 'A', max: 8 },
      { key: 'a', label: 'First node', type: 'text', default: 'D', max: 8 },
      { key: 'b', label: 'Second node', type: 'text', default: 'E', max: 8 },
    ],
    presets: [
      { label: 'One is an ancestor of the other', values: { a: 'B', b: 'D' } },
      { label: 'Different sides of the root', values: { a: 'D', b: 'F' } },
      { label: 'Not a node of the tree', values: { a: 'X' } },
    ],
    run({ edges, root, a, b }) {
      const t = rootedTree(edges, root);
      const frames = [], hl = {};
      let depth = null, showDepth = false;
      const snap = (line, note) => frames.push({
        line, note,
        root: t ? root : null,
        nodes: t ? rootedNodes(t, showDepth ? (id) => 'depth ' + depth[id] : null) : [],
        hl: Object.assign({}, hl),
      });
      snap(-1, `Find the lowest common ancestor of ${a} and ${b}, with ${root} as the root.`);
      if (!t) {
        snap(-1, `These edges do not form a tree with root ${root}: every node except the root needs exactly one parent.`);
        return { frames, result: null };
      }
      if (!t.names.includes(a) || !t.names.includes(b)) {
        snap(-1, `${t.names.includes(a) ? b : a} is not a node of this tree, so there is no answer.`);
        return { frames, result: null };
      }
      const par = t.par;
      depth = {};
      t.names.forEach((x) => { let y = x, d = 0; while (y !== root) { y = par[y]; d += 1; } depth[x] = d; });
      snap(0, `Each edge is parent then child. ${root} has no parent, so it is the root.`);
      const walk = (x) => {
        clear(hl);
        let y = x;
        while (y !== root) {
          clear(hl); hl[y] = 'visited'; hl[par[y]] = 'active';
          snap(1, `Climb from ${y} to its parent ${par[y]}.`);
          y = par[y];
        }
        clear(hl); hl[x] = 'active';
        snap(1, `${x} is ${depth[x]} ${depth[x] === 1 ? 'step' : 'steps'} below the root, so its depth is ${depth[x]}.`);
      };
      walk(a);
      walk(b);
      showDepth = true;
      clear(hl);
      snap(1, `Depths: ${a} is ${depth[a]}, ${b} is ${depth[b]}.`);
      let x = a, y = b;
      while (depth[x] > depth[y]) {
        const prev = x;
        x = par[x];
        clear(hl); hl[prev] = 'visited'; hl[x] = 'active';
        snap(2, `${prev} is deeper than ${y}, so lift it to ${x}.`);
      }
      while (depth[y] > depth[x]) {
        const prev = y;
        y = par[y];
        clear(hl); hl[prev] = 'visited'; hl[y] = 'active';
        snap(2, `${prev} is deeper than ${x}, so lift it to ${y}.`);
      }
      while (x !== y) {
        clear(hl); hl[x] = 'compare'; hl[y] = 'compare';
        snap(3, `${x} and ${y} are different, so move both up one level, to ${par[x]} and ${par[y]}.`);
        x = par[x];
        y = par[y];
      }
      clear(hl); hl[x] = 'final';
      snap(4, `${x} is the lowest common ancestor: both walks meet here.`);
      return { frames, result: x };
    },
    gen(r) {
      const L = 'ABCDEFG', n = 1 + Math.floor(r() * 7), e = [];
      for (let i = 1; i < n; i += 1) e.push([L[Math.floor(r() * i)], L[i], 1]);
      return { edges: e, root: 'A', a: L[Math.floor(r() * n)], b: L[Math.floor(r() * n)] };
    },
    tests: [
      { input: { edges: [['A', 'B', 1], ['A', 'C', 1], ['B', 'D', 1], ['B', 'E', 1], ['C', 'F', 1]], root: 'A', a: 'D', b: 'E' }, expect: 'B' },
      { input: { edges: [['A', 'B', 1], ['A', 'C', 1], ['B', 'D', 1], ['B', 'E', 1], ['C', 'F', 1]], root: 'A', a: 'D', b: 'F' }, expect: 'A' },
      { input: { edges: [['A', 'B', 1], ['A', 'C', 1], ['B', 'D', 1], ['B', 'E', 1], ['C', 'F', 1]], root: 'A', a: 'D', b: 'B' }, expect: 'B' },
      { input: { edges: [['A', 'B', 1], ['A', 'C', 1], ['B', 'D', 1], ['B', 'E', 1], ['C', 'F', 1]], root: 'A', a: 'E', b: 'F' }, expect: 'A' },
      { input: { edges: [['A', 'B', 1], ['A', 'C', 1], ['B', 'D', 1], ['B', 'E', 1], ['C', 'F', 1]], root: 'A', a: 'X', b: 'E' }, expect: null },
      { input: { edges: [], root: 'A', a: 'A', b: 'A' }, expect: 'A' },
    ],
  });

  /* ---------- union-find ---------- */
  A.add({
    id: 'union-find', name: 'Union-find (by rank, path compression)', domain: 'dsa', skill: 'dsa.trees', view: 'graph', family: 'Disjoint sets',
    summary: 'Union-find keeps a collection of items split into disjoint sets, with two fast operations: find the set an item belongs to, and merge two sets. Each set is a tree whose root names the set. Union by rank hangs the shorter tree under the taller one, which keeps the trees shallow. Path compression points every node on a find path straight at the root, so later finds are much shorter. Together the two rules make each operation almost constant time when averaged over a long run of operations (amortised). Use it for questions such as whether two items are already connected, or which pairs make a cycle.',
    complexity: [['Time per operation', 'amortised O(α(n)), where α is the inverse Ackermann function (it stays at most 4 for any input that could ever be stored)'], ['Extra space', 'O(n): one parent and one rank per item']],
    code: ['start: each name is its own parent, with rank 0', 'find(x): climb to the root; then point every node on the way straight at it', 'union(u, v): ru = find(u), rv = find(v)', '  if ru = rv: already in one set, do nothing', '  otherwise hang the lower-rank root under the other (on a tie, ru stays on top)', '  on a tie, the rank of ru goes up by one', 'done: group the names by their root'],
    inputs: [
      { key: 'pairs', label: 'Pairs to merge, e.g. "A-B, C-D"', type: 'edges', default: 'A-B, C-D, B-C, E-F, A-D', max: 20 },
    ],
    presets: [
      { label: 'Chain of merges', values: { pairs: 'A-B, B-C, C-D, D-E' } },
      { label: 'Two sets that never meet', values: { pairs: 'A-B, C-D' } },
    ],
    run({ pairs }) {
      const names = [];
      pairs.forEach(([u, v]) => {
        if (!names.includes(u)) names.push(u);
        if (!names.includes(v)) names.push(v);
      });
      const par = {}, rank = {}, hl = {}, eh = {}, frames = [];
      names.forEach((x) => { par[x] = x; rank[x] = 0; });
      let merges = 0;
      const rootOf = (x) => { let r = x; while (par[r] !== r) r = par[r]; return r; };
      const depthOf = (x) => { let r = x, d = 0; while (par[r] !== r) { r = par[r]; d += 1; } return d; };
      const find = (x) => {
        const d = depthOf(x), r = rootOf(x);
        let y = x;
        while (y !== r) { const nx = par[y]; par[y] = r; y = nx; }
        return { root: r, depth: d };
      };
      const snap = (line, note) => frames.push({
        line, note,
        nodes: names.map((x) => ({ id: x })),
        edges: names.filter((x) => par[x] !== x).map((x) => [par[x], x, 1]),
        directed: true,
        weighted: false,
        nodeHl: Object.assign({}, hl),
        edgeHl: Object.assign({}, eh),
        nodeLabel: Object.fromEntries(names.map((x) => [x, 'rank ' + rank[x]])),
      });
      snap(0, names.length ? 'Start: every name is its own set, with rank 0. Rank is a rough upper bound on how deep the tree for a set can grow.' : 'No pairs, so there are no sets.');
      for (const [u, v] of pairs) {
        clear(hl); clear(eh);
        hl[u] = 'compare'; hl[v] = 'compare';
        snap(2, `Union ${u} and ${v}: first find the root of each.`);
        const fu = find(u), fv = find(v);
        if (fu.depth >= 2 || fv.depth >= 2) {
          clear(hl); hl[fu.root] = 'visited'; hl[fv.root] = 'visited';
          snap(1, `find(${u}) took ${fu.depth} step${fu.depth === 1 ? '' : 's'} to ${fu.root}; find(${v}) took ${fv.depth} to ${fv.root}. Nodes on those paths now point straight at their roots.`);
        }
        clear(hl);
        if (fu.root === fv.root) {
          hl[fu.root] = 'done';
          snap(3, `${u} and ${v} already share the root ${fu.root}: they are in one set, so nothing changes.`);
          continue;
        }
        let ru = fu.root, rv = fv.root;
        if (rank[ru] < rank[rv]) { const tmp = ru; ru = rv; rv = tmp; }
        const tie = rank[ru] === rank[rv];
        par[rv] = ru;
        merges += 1;
        clear(hl); hl[ru] = 'active'; hl[rv] = 'write';
        eh[H.ek(ru, rv, true)] = 'write';
        snap(4, tie ? `Equal ranks, so ${ru} stays on top and ${rv} hangs under it. The tree can grow one level taller.` : `${rv} has the smaller rank, so it hangs under ${ru}. The shorter tree goes underneath, so the depth does not grow.`);
        if (tie) {
          rank[ru] += 1;
          clear(hl); hl[ru] = 'final';
          snap(5, `The ranks were equal, so the rank of ${ru} goes up to ${rank[ru]}.`);
        }
      }
      clear(hl); clear(eh);
      const groups = {};
      names.forEach((x) => { const r = rootOf(x); (groups[r] = groups[r] || []).push(x); });
      const sets = Object.keys(groups).sort(cmp).map((r) => [r, groups[r].slice().sort(cmp)]);
      const parts = sets.map(([r, m]) => `${r}: ${m.join(', ')}`);
      snap(6, sets.length ? `Done. ${merges} merges. Sets: ${parts.join('; ')}.` : 'Done. No pairs, so no sets.');
      return { frames, result: { merges, sets } };
    },
    gen(r) {
      const L = 'ABCDEF', k = Math.floor(r() * 6), e = [];
      for (let i = 0; i < k; i += 1) e.push([L[Math.floor(r() * 6)], L[Math.floor(r() * 6)], 1]);
      return { pairs: e };
    },
    tests: [
      { input: { pairs: [['A', 'B', 1], ['C', 'D', 1], ['B', 'C', 1], ['E', 'F', 1], ['A', 'D', 1]] }, expect: { merges: 4, sets: [['A', ['A', 'B', 'C', 'D']], ['E', ['E', 'F']]] } },
      { input: { pairs: [] }, expect: { merges: 0, sets: [] } },
      { input: { pairs: [['A', 'A', 1]] }, expect: { merges: 0, sets: [['A', ['A']]] } },
      { input: { pairs: [['A', 'B', 1], ['B', 'C', 1]] }, expect: { merges: 2, sets: [['A', ['A', 'B', 'C']]] } },
      { input: { pairs: [['B', 'A', 1], ['C', 'D', 1], ['A', 'C', 1]] }, expect: { merges: 3, sets: [['B', ['A', 'B', 'C', 'D']]] } },
    ],
  });

  /* ---------- expression tree (postfix) ---------- */
  function exText(T, id) {
    const nd = T[id];
    return nd.op == null ? nd.label : `(${exText(T, nd.l)} ${nd.op} ${exText(T, nd.r)})`;
  }
  function exNodes(T, top) {
    const out = [];
    const walk = (id) => {
      const nd = T[id];
      const o = { id, label: nd.label, children: nd.op == null ? [] : [nd.l, nd.r] };
      if (nd.op != null) o.note = `= ${nd.v}`;
      out.push(o);
      if (nd.op != null) { walk(nd.l); walk(nd.r); }
    };
    if (top != null) walk(top);
    return out;
  }

  A.add({
    id: 'expression-tree', name: 'Expression tree build and evaluate', domain: 'dsa', skill: 'dsa.trees', view: 'tree', family: 'Expression trees',
    summary: 'An expression tree stores an arithmetic expression: operators sit at the inner nodes and numbers at the leaves. Here it is built from postfix notation (operands first, operator after), using a stack. A number is pushed as a leaf. An operator pops its two operands and pushes a new node that holds both, so the tree is built bottom up. The value of the finished tree is the answer. Postfix needs no brackets, because the order of the tokens already fixes how the parts group.',
    complexity: [['Time', 'O(n) for n tokens'], ['Extra space', 'O(n) for the nodes and the stack']],
    code: ['read the tokens from left to right; keep a stack of subtrees', 'for each token t:', '  if t is a number: push a leaf holding t', '  if t is an operator and the stack has two items: pop right, pop left, push a node (left, t, right)', '  otherwise: not a valid expression, stop', 'end: if exactly one item is left, it is the root; its value is the answer'],
    inputs: [
      { key: 'postfix', label: 'Postfix expression (numbers and + - *)', type: 'text', default: '3 4 + 2 * 5 -', max: 40 },
    ],
    presets: [
      { label: 'Subtraction order', values: { postfix: '10 4 -' } },
      { label: 'Nested: 2 + (3 * 4)', values: { postfix: '2 3 4 * +' } },
      { label: 'Not enough operands', values: { postfix: '1 +' } },
    ],
    run({ postfix }) {
      const toks = postfix.split(/\s+/).filter((t) => t.length > 0);
      const T = {}, stack = [], frames = [];
      let n = 0;
      const top = () => (stack.length ? stack[stack.length - 1] : null);
      const snap = (line, note, hl) => frames.push({
        line, note,
        root: top(),
        nodes: exNodes(T, top()),
        hl: Object.assign({}, hl || {}),
        side: [{ label: 'Stack (top last)', items: stack.map((id) => exText(T, id)) }],
      });
      snap(0, toks.length ? `Read ${toks.length} tokens from left to right.` : 'No tokens: an empty expression is not valid.');
      for (const t of toks) {
        if (/^[0-9]+$/.test(t)) {
          const id = 'n' + n;
          n += 1;
          T[id] = { id, label: t, op: null, l: null, r: null, v: Number(t) };
          stack.push(id);
          snap(2, `${t} is a number: push a leaf for it.`, { [id]: 'write' });
        } else if (t === '+' || t === '-' || t === '*') {
          if (stack.length < 2) {
            snap(4, `${t} needs two operands, but the stack has ${stack.length}. This is not a valid expression.`, {});
            return { frames, result: null };
          }
          const r = stack[stack.length - 1], l = stack[stack.length - 2];
          snap(3, `${t}: the two top items are ${exText(T, l)} and ${exText(T, r)}.`, { [l]: 'compare', [r]: 'compare' });
          stack.pop();
          stack.pop();
          const v = t === '+' ? T[l].v + T[r].v : t === '-' ? T[l].v - T[r].v : T[l].v * T[r].v;
          const id = 'n' + n;
          n += 1;
          T[id] = { id, label: t, op: t, l, r, v };
          stack.push(id);
          snap(3, `Pop both operands, then push one node that holds ${t} and both, with value ${v}.`, { [id]: 'final' });
        } else {
          snap(4, `"${t}" is neither a number nor + - *. This is not a valid expression.`, {});
          return { frames, result: null };
        }
      }
      if (stack.length !== 1) {
        snap(4, `${stack.length} items are on the stack, but exactly one is needed. This is not a valid expression.`, {});
        return { frames, result: null };
      }
      const root = stack[0];
      snap(5, `One item is left, so it is the root. The expression reads ${exText(T, root)} and its value is ${T[root].v}.`, { [root]: 'final' });
      if (Object.values(T).some((x) => !Number.isSafeInteger(x.v))) {
        snap(5, 'Some value grew past 9,007,199,254,740,991 (2^53 - 1), the largest whole number JavaScript stores exactly, so the lab reports no result instead of a rounded one.');
        return { frames, result: null };
      }
      return { frames, result: { value: T[root].v, infix: exText(T, root) } };
    },
    gen(r) {
      const ops = ['+', '-', '*'], k = 1 + Math.floor(r() * 4), toks = [];
      let operands = k, opsLeft = k - 1, depth = 0;
      while (operands + opsLeft > 0) {
        if (operands > 0 && (opsLeft === 0 || depth < 2 || r() < 0.5)) {
          toks.push(String(Math.floor(r() * 10)));
          operands -= 1;
          depth += 1;
        } else {
          toks.push(ops[Math.floor(r() * 3)]);
          opsLeft -= 1;
          depth -= 1;
        }
      }
      return { postfix: toks.join(' ') };
    },
    tests: [
      { input: { postfix: '3 4 + 2 *' }, expect: { value: 14, infix: '((3 + 4) * 2)' } },
      { input: { postfix: '5' }, expect: { value: 5, infix: '5' } },
      { input: { postfix: '4 2 -' }, expect: { value: 2, infix: '(4 - 2)' } },
      { input: { postfix: '2 3 4 * +' }, expect: { value: 14, infix: '(2 + (3 * 4))' } },
      { input: { postfix: '' }, expect: null },
      { input: { postfix: '1 +' }, expect: null },
      { input: { postfix: '2 3' }, expect: null },
    ],
  });

  /* ---------- tree height and diameter ---------- */
  A.add({
    id: 'tree-height-diameter', name: 'Tree height and diameter', domain: 'dsa', skill: 'dsa.trees', view: 'tree', family: 'Tree properties',
    summary: 'The height of a rooted tree is the number of edges on the longest path from the root down to a leaf. The diameter is the number of edges on the longest path between any two nodes, which need not pass through the root. A post-order walk computes both in one pass. Each node first receives the heights of its children, which gives its own height. Then the two longest branches from that node, taken from different children (a missing branch counts 0), give the longest path through it. The diameter is the largest of those values.',
    complexity: [['Time', 'O(n): one post-order walk'], ['Extra space', 'O(h) for the recursion, where h is the height in edges']],
    code: ['visit(v): go down, visiting each child first (post-order)', '  for each child c: visit(c), then take height(c) + 1', 'height(v) = the largest of those values (0 for a leaf)', 'through(v) = the two largest values added together (a missing one counts 0)', 'diameter = the largest through(v) seen so far', 'done: height = height(root)'],
    inputs: [
      { key: 'edges', label: 'Tree edges as parent-child, e.g. "A-B, A-C"', type: 'edges', default: 'A-B, A-C, B-D, B-E, C-F', max: 30 },
      { key: 'root', label: 'Root', type: 'text', default: 'A', max: 8 },
    ],
    presets: [
      { label: 'A chain', values: { edges: 'A-B, B-C, C-D' } },
      { label: 'A single node', values: { edges: '' } },
      { label: 'Not a tree (two roots)', values: { edges: 'A-B', root: 'Z' } },
    ],
    run({ edges, root }) {
      const t = rootedTree(edges, root);
      const frames = [], hl = {}, hgt = {};
      let diameter = 0;
      const snap = (line, note) => frames.push({
        line, note,
        root: t ? root : null,
        nodes: t ? rootedNodes(t, (id) => (hgt[id] != null ? 'h ' + hgt[id] : null)) : [],
        hl: Object.assign({}, hl),
      });
      snap(-1, `Measure the tree rooted at ${root}: its height and its diameter.`);
      if (!t) {
        snap(-1, `These edges do not form a tree with root ${root}: every node except the root needs exactly one parent.`);
        return { frames, result: null };
      }
      const visit = (id) => {
        clear(hl); hl[id] = 'active';
        snap(0, `Go down to ${id}. Its children are finished first.`);
        const branches = [];
        t.kids[id].forEach((c) => {
          visit(c);
          branches.push(hgt[c] + 1);
        });
        hgt[id] = branches.length ? Math.max(...branches) : 0;
        clear(hl); hl[id] = 'visited';
        snap(2, `Height of ${id}: ${hgt[id] === 0 ? 'it is a leaf, so 0' : `its largest child branch, ${hgt[id]}`}.`);
        branches.sort((x, y) => y - x);
        const through = (branches[0] || 0) + (branches[1] || 0);
        snap(3, `The longest path through ${id} uses its two longest branches: ${through} ${through === 1 ? 'edge' : 'edges'}.`);
        if (through > diameter) diameter = through;
        clear(hl); hl[id] = 'final';
        snap(4, `Best diameter so far: ${diameter}.`);
      };
      visit(root);
      clear(hl);
      snap(5, `Done: height ${hgt[root]}, diameter ${diameter}.`);
      return { frames, result: { height: hgt[root], diameter } };
    },
    gen(r) {
      const L = 'ABCDEFG', n = 1 + Math.floor(r() * 7), e = [];
      for (let i = 1; i < n; i += 1) e.push([L[Math.floor(r() * i)], L[i], 1]);
      return { edges: e, root: 'A' };
    },
    tests: [
      { input: { edges: [['A', 'B', 1], ['A', 'C', 1], ['B', 'D', 1], ['B', 'E', 1], ['C', 'F', 1]], root: 'A' }, expect: { height: 2, diameter: 4 } },
      { input: { edges: [], root: 'A' }, expect: { height: 0, diameter: 0 } },
      { input: { edges: [['A', 'B', 1], ['B', 'C', 1], ['C', 'D', 1]], root: 'A' }, expect: { height: 3, diameter: 3 } },
      { input: { edges: [['A', 'B', 1]], root: 'A' }, expect: { height: 1, diameter: 1 } },
      { input: { edges: [['A', 'B', 1], ['A', 'C', 1], ['A', 'D', 1]], root: 'A' }, expect: { height: 1, diameter: 2 } },
      { input: { edges: [['A', 'B', 1]], root: 'Z' }, expect: null },
    ],
  });

})();

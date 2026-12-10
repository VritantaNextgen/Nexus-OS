"""Independent references for the "trees" group of the Algorithm Lab.

Written from docs/algo_specs/trees.md alone. site/algos/trees.js was not read.
Each entry is a REF because every result is unique under the spec's conventions.
The balanced-tree builders assert their invariants before returning.
"""
import bisect
import re
from collections import deque


# ----------------------------------------------------------------- shared helpers

class BNode:
    __slots__ = ("key", "left", "right")

    def __init__(self, key):
        self.key = key
        self.left = None
        self.right = None


def bst_build(keys):
    """Shared BST build rule: keys in given order, first key is root, duplicates skipped."""
    root = None
    for k in keys:
        if root is None:
            root = BNode(k)
            continue
        cur = root
        while True:
            if k == cur.key:
                break
            if k < cur.key:
                if cur.left is None:
                    cur.left = BNode(k)
                    break
                cur = cur.left
            else:
                if cur.right is None:
                    cur.right = BNode(k)
                    break
                cur = cur.right
    return root


def null_preorder(node, label):
    """Node, then left subtree, then right subtree; each empty child is None."""
    out = []

    def walk(n):
        if n is None:
            out.append(None)
            return
        out.append(label(n))
        walk(n.left)
        walk(n.right)

    walk(node)
    return out


# ----------------------------------------------------------------- bst-search

def ref_bst_search(inp):
    root = bst_build(inp["keys"])
    target = inp["target"]
    path = []
    cur = root
    while cur is not None:
        path.append(cur.key)
        if target == cur.key:
            return {"found": True, "path": path}
        cur = cur.left if target < cur.key else cur.right
    return {"found": False, "path": path}


# ----------------------------------------------------------------- bst-delete
# Recursive deletion (the spec's pointer walk is not used here).

def _bst_delete(node, target):
    """Return (new subtree root, found)."""
    if node is None:
        return None, False
    if target < node.key:
        node.left, found = _bst_delete(node.left, target)
        return node, found
    if target > node.key:
        node.right, found = _bst_delete(node.right, target)
        return node, found
    # target is this node
    if node.left is None:                  # rule 1: no left child -> right child
        return node.right, True
    if node.right is None:                 # rule 2: left child only -> left child
        return node.left, True
    s = node.right                         # rule 3: minimum of the right subtree
    while s.left is not None:
        s = s.left
    node.key = s.key
    node.right, _ = _bst_delete(node.right, s.key)   # s has no left child: rule 1
    return node, True


def ref_bst_delete(inp):
    root = bst_build(inp["keys"])
    root, found = _bst_delete(root, inp["target"])
    return {"found": found, "preorder": null_preorder(root, lambda n: n.key)}


# ----------------------------------------------------------------- tree-traversals

def ref_tree_traversals(inp):
    root = bst_build(inp["keys"])
    if root is None:
        return {"preorder": [], "inorder": [], "postorder": [], "levelorder": []}
    pre, ino, post = [], [], []

    def walk(n):
        if n is None:
            return
        pre.append(n.key)
        walk(n.left)
        ino.append(n.key)
        walk(n.right)
        post.append(n.key)

    walk(root)
    level = []
    q = deque([root])
    while q:
        n = q.popleft()
        level.append(n.key)
        if n.left is not None:
            q.append(n.left)
        if n.right is not None:
            q.append(n.right)
    return {"preorder": pre, "inorder": ino, "postorder": post, "levelorder": level}


# ----------------------------------------------------------------- avl-insert
# Recursive insert with rebalancing on the way back up. Rotation choice uses the
# new key against the child's key, as the spec states.

class AVLNode:
    __slots__ = ("key", "left", "right", "h")

    def __init__(self, key):
        self.key = key
        self.left = None
        self.right = None
        self.h = 1


def _h(n):
    return 0 if n is None else n.h


def _fix(n):
    n.h = 1 + max(_h(n.left), _h(n.right))


def _rot_right(y):
    x = y.left
    y.left = x.right
    x.right = y
    _fix(y)
    _fix(x)
    return x


def _rot_left(x):
    y = x.right
    x.right = y.left
    y.left = x
    _fix(x)
    _fix(y)
    return y


def _avl_insert(n, k):
    if n is None:
        return AVLNode(k)
    if k < n.key:
        n.left = _avl_insert(n.left, k)
    elif k > n.key:
        n.right = _avl_insert(n.right, k)
    else:
        return n                           # duplicate: skipped
    _fix(n)
    bal = _h(n.left) - _h(n.right)
    if bal > 1 and k < n.left.key:         # LL
        return _rot_right(n)
    if bal > 1:                            # LR
        n.left = _rot_left(n.left)
        return _rot_right(n)
    if bal < -1 and k > n.right.key:       # RR
        return _rot_left(n)
    if bal < -1:                           # RL
        n.right = _rot_right(n.right)
        return _rot_left(n)
    return n


def _avl_check(root, keys):
    """Invariants: AVL balance in [-1, 1], stored heights correct, in-order = sorted keys."""
    order = []

    def walk(n):
        if n is None:
            return 0
        hl = walk(n.left)
        order.append(n.key)
        hr = walk(n.right)
        assert abs(hl - hr) <= 1, "AVL balance violated"
        assert n.h == 1 + max(hl, hr), "AVL stored height wrong"
        return n.h

    walk(root)
    assert order == sorted(set(keys)), "AVL in-order is not sorted keys"


def ref_avl_insert(inp):
    root = None
    for k in inp["keys"]:
        root = _avl_insert(root, k)
    _avl_check(root, inp["keys"])
    return null_preorder(root, lambda n: [n.key, n.h]) if root is not None else [None]


# ----------------------------------------------------------------- red-black-insert
# CLRS-style insert with parent pointers, following the spec's fix-up cases.

class RBNode:
    __slots__ = ("key", "colour", "left", "right", "parent")

    def __init__(self, key):
        self.key = key
        self.colour = "red"
        self.left = None
        self.right = None
        self.parent = None


class _RBTree:
    def __init__(self):
        self.root = None


def _col(n):
    return "black" if n is None else n.colour


def _rb_rot_left(T, x):
    y = x.right
    x.right = y.left
    if y.left is not None:
        y.left.parent = x
    y.parent = x.parent
    if x.parent is None:
        T.root = y
    elif x is x.parent.left:
        x.parent.left = y
    else:
        x.parent.right = y
    y.left = x
    x.parent = y


def _rb_rot_right(T, x):
    y = x.left
    x.left = y.right
    if y.right is not None:
        y.right.parent = x
    y.parent = x.parent
    if x.parent is None:
        T.root = y
    elif x is x.parent.right:
        x.parent.right = y
    else:
        x.parent.left = y
    y.right = x
    x.parent = y


def _rb_insert(T, k):
    parent = None
    cur = T.root
    while cur is not None:
        if k == cur.key:
            return
        parent = cur
        cur = cur.left if k < cur.key else cur.right
    z = RBNode(k)
    z.parent = parent
    if parent is None:
        T.root = z
    elif k < parent.key:
        parent.left = z
    else:
        parent.right = z

    while z.parent is not None and z.parent.colour == "red":
        p = z.parent
        g = p.parent                       # exists: a red parent is never the root
        if p is g.left:
            u = g.right
            if _col(u) == "red":           # case 1
                p.colour = "black"
                u.colour = "black"
                g.colour = "red"
                z = g
                continue
            if z is p.right:              # case 2: bend -> straight line
                z = p
                _rb_rot_left(T, z)
                p = z.parent
            p.colour = "black"             # case 3
            g.colour = "red"
            _rb_rot_right(T, g)
        else:
            u = g.left
            if _col(u) == "red":           # case 1 (mirror)
                p.colour = "black"
                u.colour = "black"
                g.colour = "red"
                z = g
                continue
            if z is p.left:               # case 2 (mirror)
                z = p
                _rb_rot_right(T, z)
                p = z.parent
            p.colour = "black"             # case 3 (mirror)
            g.colour = "red"
            _rb_rot_left(T, g)
    T.root.colour = "black"


def _rb_check(root, keys):
    """Invariants: black root, no red node with a red child, equal black height on
    every path, parent pointers consistent, in-order = sorted keys."""
    assert _col(root) == "black", "root is not black"
    order = []

    def walk(n):
        if n is None:
            return 1                       # NIL leaf counts as one black
        if n.colour == "red":
            assert _col(n.left) == "black" and _col(n.right) == "black", "red node has red child"
        for c in (n.left, n.right):
            assert c is None or c.parent is n, "parent pointer broken"
        bl = walk(n.left)
        order.append(n.key)
        br = walk(n.right)
        assert bl == br, "black heights differ"
        return bl + (1 if n.colour == "black" else 0)

    walk(root)
    assert order == sorted(set(keys)), "RB in-order is not sorted keys"


def ref_red_black_insert(inp):
    T = _RBTree()
    for k in inp["keys"]:
        _rb_insert(T, k)
    _rb_check(T.root, inp["keys"])
    if T.root is None:
        return [None]
    return null_preorder(T.root, lambda n: [n.key, n.colour])


# ----------------------------------------------------------------- b-tree-insert
# Recursive insert: each call returns a split (median, right node) to its parent.

class BT:
    def __init__(self, keys):
        self.keys = keys
        self.children = []


def _bt_insert(node, k, order):
    """Return (is_duplicate, split) where split is None or (median, right_node)."""
    if k in node.keys:
        return True, None
    if not node.children:
        bisect.insort(node.keys, k)
    else:
        i = bisect.bisect_left(node.keys, k)   # count of keys smaller than k
        dup, split = _bt_insert(node.children[i], k, order)
        if dup:
            return True, None
        if split is not None:
            median, right = split
            node.keys.insert(i, median)
            node.children.insert(i + 1, right)
    if len(node.keys) < order:
        return False, None
    mid = order // 2
    median = node.keys[mid]
    right = BT(node.keys[mid + 1:])
    right.children = node.children[mid + 1:]
    node.keys = node.keys[:mid]
    node.children = node.children[: mid + 1]
    return False, (median, right)


def _bt_check(root, order, keys):
    """Invariants: key bounds, child count = keys + 1, equal leaf depth, sorted in-order."""
    leaf_depths = set()
    inorder = []

    def walk(n, depth, is_root):
        assert n.keys == sorted(n.keys) and len(set(n.keys)) == len(n.keys), "keys not sorted"
        assert len(n.keys) <= order - 1, "too many keys"
        if is_root:
            assert len(n.keys) >= 1, "empty root"
        else:
            assert len(n.keys) >= (order + 1) // 2 - 1, "too few keys"
        if n.children:
            assert len(n.children) == len(n.keys) + 1, "child count wrong"
            for idx, c in enumerate(n.children):
                walk(c, depth + 1, False)
                if idx < len(n.keys):
                    inorder.append(n.keys[idx])
            inorder.append(None)
        else:
            leaf_depths.add(depth)
            inorder.extend(n.keys)

    walk(root, 0, True)
    assert len(leaf_depths) == 1, "leaves at different depths"
    flat = [x for x in inorder if x is not None]
    assert flat == sorted(set(keys)), "B-tree in-order is not sorted keys"


def ref_b_tree_insert(inp):
    order = inp["order"]
    root = None
    for k in inp["keys"]:
        if root is None:
            root = BT([k])
            continue
        _dup, split = _bt_insert(root, k, order)
        if split is not None:
            median, right = split
            old = root
            root = BT([median])
            root.children = [old, right]
    if root is None:
        return []
    _bt_check(root, order, inp["keys"])
    out = []

    def walk(n):
        out.append([list(n.keys), len(n.children)])
        for c in n.children:
            walk(c)

    walk(root)
    return out


# ----------------------------------------------------------------- segment-tree
# Brute force: plain slice sums before and after the point update.

def ref_segment_tree(inp):
    vals = list(inp["values"])
    n = len(vals)
    lo, hi, pos, val = inp["from"], inp["to"], inp["pos"], inp["val"]
    if lo > hi or hi >= n or pos >= n:
        return None
    before = sum(vals[lo:hi + 1])
    vals[pos] = val
    after = sum(vals[lo:hi + 1])
    return {"before": before, "after": after}


# ----------------------------------------------------------------- fenwick-tree
# Brute force: each cell is the sum of the value slice it covers, (i - lowbit(i), i].

def ref_fenwick_tree(inp):
    vals = list(inp["values"])
    n = len(vals)
    pos, delta, lo, hi = inp["pos"], inp["delta"], inp["from"], inp["to"]
    if lo > hi or hi >= n or pos >= n:
        return None
    before = sum(vals[lo:hi + 1])
    vals[pos] += delta
    after = sum(vals[lo:hi + 1])
    cells = []
    for i in range(1, n + 1):
        low = i & -i
        cells.append(sum(vals[j - 1] for j in range(i - low + 1, i + 1)))
    return {"before": before, "after": after, "tree": cells}


# ----------------------------------------------------------------- rooted tree from edges
# Shared validity rule for lca and tree-height-diameter.

def _rooted_tree(edges, root):
    """Return (parent_map, node_set), or None when the edges are not a valid tree at root."""
    parents = {}
    nodes = {root}
    for e in edges:
        p, c = e[0], e[1]
        nodes.add(p)
        nodes.add(c)
        if c == root:
            return None                    # root must have no parent
        if c in parents:
            return None                    # a second parent edge for c
        parents[c] = p
    for n in nodes:
        if n != root and n not in parents:
            return None                    # non-root node with no parent
    for n in nodes:
        seen = set()
        cur = n
        while cur != root:
            if cur in seen:
                return None                # cycle
            seen.add(cur)
            cur = parents[cur]
    return parents, nodes


# ----------------------------------------------------------------- lca
# Ancestor set of a, then walk up from b to the first node in that set.

def ref_lca(inp):
    root = inp["root"]
    built = _rooted_tree(inp["edges"], root)
    if built is None:
        return None
    parents, nodes = built
    a, b = inp["a"], inp["b"]
    if a not in nodes or b not in nodes:
        return None
    ancestors = set()
    cur = a
    while True:
        ancestors.add(cur)
        if cur == root:
            break
        cur = parents[cur]
    cur = b
    while cur not in ancestors:
        cur = parents[cur]
    return cur


# ----------------------------------------------------------------- tree-height-diameter
# All-pairs BFS over the undirected tree. Height is the BFS depth from the root.

def _bfs(adj, start):
    dist = {start: 0}
    q = deque([start])
    while q:
        u = q.popleft()
        for v in adj[u]:
            if v not in dist:
                dist[v] = dist[u] + 1
                q.append(v)
    return dist


def ref_tree_height_diameter(inp):
    root = inp["root"]
    built = _rooted_tree(inp["edges"], root)
    if built is None:
        return None
    parents, nodes = built
    adj = {n: [] for n in nodes}
    for c, p in parents.items():
        adj[c].append(p)
        adj[p].append(c)
    height = max(_bfs(adj, root).values())
    diameter = 0
    for s in nodes:
        diameter = max(diameter, max(_bfs(adj, s).values()))
    return {"height": height, "diameter": diameter}


# ----------------------------------------------------------------- union-find
# Naive component labelling for merges and membership. Roots follow the spec's
# rank rule: on a tie the root of the first argument stays the root.

def ref_union_find(inp):
    pairs = inp["pairs"]
    croot = {}    # name -> current root name of its component (naive labelling)
    rank = {}     # root name -> rank
    names = []
    for p in pairs:
        for x in (p[0], p[1]):
            if x not in croot:
                croot[x] = x
                rank[x] = 0
                names.append(x)
    merges = 0
    for p in pairs:
        ru, rv = croot[p[0]], croot[p[1]]
        if ru == rv:
            continue
        merges += 1
        equal = rank[ru] == rank[rv]
        if rank[ru] < rank[rv]:
            ru, rv = rv, ru
        for x in names:
            if croot[x] == rv:
                croot[x] = ru
        if equal:
            rank[ru] += 1
    groups = {}
    for x in names:
        groups.setdefault(croot[x], []).append(x)
    sets = [[r, sorted(m)] for r, m in sorted(groups.items(), key=lambda kv: kv[0])]
    return {"merges": merges, "sets": sets}


# ----------------------------------------------------------------- expression-tree
# Stack of (infix text, value). Values are Python ints, computed without eval.

_NUM = re.compile(r"[0-9]+")


def ref_expression_tree(inp):
    text = inp["postfix"]
    stack = []
    seen = []
    for tok in text.split():
        if _NUM.fullmatch(tok):
            stack.append((tok, int(tok)))
            seen.append(int(tok))
        elif tok in ("+", "-", "*"):
            if len(stack) < 2:
                return None
            r_infix, r_val = stack.pop()
            l_infix, l_val = stack.pop()
            if tok == "+":
                val = l_val + r_val
            elif tok == "-":
                val = l_val - r_val
            else:
                val = l_val * r_val
            stack.append(("(" + l_infix + " " + tok + " " + r_infix + ")", val))
            seen.append(val)
        else:
            return None
    if len(stack) != 1:
        return None
    if any(abs(v) > 2**53 - 1 for v in seen):
        return None   # spec: values beyond JavaScript's exact integer range give no result
    infix, val = stack[0]
    return {"value": val, "infix": infix}


REF = {
    "bst-search": ref_bst_search,
    "bst-delete": ref_bst_delete,
    "tree-traversals": ref_tree_traversals,
    "avl-insert": ref_avl_insert,
    "red-black-insert": ref_red_black_insert,
    "b-tree-insert": ref_b_tree_insert,
    "segment-tree": ref_segment_tree,
    "fenwick-tree": ref_fenwick_tree,
    "lca": ref_lca,
    "union-find": ref_union_find,
    "expression-tree": ref_expression_tree,
    "tree-height-diameter": ref_tree_height_diameter,
}

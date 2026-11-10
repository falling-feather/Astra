import type { ContestId, ContestInput } from './types.ts';
const pyDSU = `class DSU:
    def __init__(self, n):
        self.parent = list(range(n))
        self.size = [1] * n
    def find(self, x):
        if self.parent[x] != x:
            self.parent[x] = self.find(self.parent[x])
        return self.parent[x]
    def union(self, a, b):
        a, b = self.find(a), self.find(b)
        if a == b:
            return False
        if self.size[a] < self.size[b]:
            a, b = b, a
        self.parent[b] = a
        self.size[a] += self.size[b]
        return True
`;
const pyBodies: Record<ContestId, string> = {
  dfs: `    n, start = data['n'], data['start']
    graph = [[] for _ in range(n)]
    for e in data['edges']:
        graph[e['from']].append(e['to'])
        if not data['directed']:
            graph[e['to']].append(e['from'])
    for row in graph:
        row.sort()
    visited, order = [False] * n, []
    def dfs(u):
        visited[u] = True
        order.append(u)
        for v in graph[u]:
            if not visited[v]:
                dfs(v)
    dfs(start)
    return ' '.join(map(str, order))`,
  bfs: `    from collections import deque
    n, start, target = data['n'], data['start'], data['target']
    graph = [[] for _ in range(n)]
    for e in data['edges']:
        graph[e['from']].append(e['to'])
        if not data['directed']:
            graph[e['to']].append(e['from'])
    for row in graph:
        row.sort()
    dist = [-1] * n
    dist[start] = 0
    queue = deque([start])
    while queue:
        u = queue.popleft()
        for v in graph[u]:
            if dist[v] == -1:
                dist[v] = dist[u] + 1
                queue.append(v)
    return str(dist[target])`,
  backtrack: `    a = data['values']
    used, path, answers = [False] * len(a), [], []
    def dfs():
        if len(path) == len(a):
            answers.append(path.copy())
            return
        for i, value in enumerate(a):
            if used[i]:
                continue
            used[i] = True
            path.append(value)
            dfs()
            path.pop()
            used[i] = False
    dfs()
    return str(len(answers))`,
  dijkstra: `    import heapq
    n, start, target = data['n'], data['start'], data['target']
    graph = [[] for _ in range(n)]
    for e in data['edges']:
        graph[e['from']].append((e['to'], e['weight']))
    dist = [float('inf')] * n
    dist[start] = 0
    heap = [(0, start)]
    while heap:
        distance, u = heapq.heappop(heap)
        if distance != dist[u]:
            continue
        for v, weight in graph[u]:
            candidate = distance + weight
            if candidate < dist[v]:
                dist[v] = candidate
                heapq.heappush(heap, (candidate, v))
    return str(-1 if dist[target] == float('inf') else dist[target])`,
  topological: `    from collections import deque
    n = data['n']
    graph, degree = [[] for _ in range(n)], [0] * n
    for e in data['edges']:
        graph[e['from']].append(e['to'])
        degree[e['to']] += 1
    for row in graph:
        row.sort()
    queue = deque(i for i in range(n) if degree[i] == 0)
    order = []
    while queue:
        u = queue.popleft()
        order.append(u)
        for v in graph[u]:
            degree[v] -= 1
            if degree[v] == 0:
                queue.append(v)
    return 'CYCLE' if len(order) != n else ' '.join(map(str, order))`,
  kruskal: `    dsu = DSU(data['n'])
    edges = sorted(data['edges'], key=lambda e: (e['weight'], e['from'], e['to']))
    total, accepted = 0, 0
    for e in edges:
        if dsu.union(e['from'], e['to']):
            total += e['weight']
            accepted += 1
    return str(total) if accepted == data['n'] - 1 else 'DISCONNECTED'`,
  knapsack: `    capacity, items = data['capacity'], data['items']
    dp = [[0] * (capacity + 1) for _ in range(len(items) + 1)]
    for i, item in enumerate(items, 1):
        for c in range(capacity + 1):
            dp[i][c] = dp[i - 1][c]
            if item['weight'] <= c:
                dp[i][c] = max(dp[i][c], dp[i - 1][c - item['weight']] + item['value'])
    return str(dp[-1][capacity])`,
  lis: `    a = data['values']
    dp = [1] * len(a)
    for i in range(len(a)):
        for j in range(i):
            if a[j] < a[i]:
                dp[i] = max(dp[i], dp[j] + 1)
    return str(max(dp))`,
  'union-find': `    dsu = DSU(data['n'])
    answers = []
    for op in data['operations']:
        args = op['args']
        if op['type'] == 'union':
            dsu.union(args[0], args[1])
        elif op['type'] == 'find':
            answers.append(dsu.find(args[0]))
        else:
            answers.append(int(dsu.find(args[0]) == dsu.find(args[1])))
    return ' '.join(map(str, answers))`,
  fenwick: `    a, ops = data['values'], data['operations']
    n = len(a)
    tree = [0] * (n + 1)
    def add(i, delta):
        while i <= n:
            tree[i] += delta
            i += i & -i
    def prefix(i):
        answer = 0
        while i > 0:
            answer += tree[i]
            i -= i & -i
        return answer
    for i, value in enumerate(a, 1):
        add(i, value)
    answers = []
    for op in ops:
        args = op['args']
        if op['type'] == 'add':
            add(args[0], args[1])
        elif op['type'] == 'sum':
            answers.append(prefix(args[0]))
        else:
            answers.append(prefix(args[1]) - prefix(args[0] - 1))
    return ' '.join(map(str, answers))`,
  'segment-tree': `    a = data['values']
    tree = [0] * (4 * len(a))
    def build(node, lo, hi):
        if lo == hi:
            tree[node] = a[lo]
            return
        mid = (lo + hi) // 2
        build(node * 2, lo, mid)
        build(node * 2 + 1, mid + 1, hi)
        tree[node] = tree[node * 2] + tree[node * 2 + 1]
    def update(node, lo, hi, index, value):
        if lo == hi:
            tree[node] = value
            return
        mid = (lo + hi) // 2
        if index <= mid:
            update(node * 2, lo, mid, index, value)
        else:
            update(node * 2 + 1, mid + 1, hi, index, value)
        tree[node] = tree[node * 2] + tree[node * 2 + 1]
    def query(node, lo, hi, left, right):
        if right < lo or hi < left:
            return 0
        if left <= lo and hi <= right:
            return tree[node]
        mid = (lo + hi) // 2
        return query(node * 2, lo, mid, left, right) + query(node * 2 + 1, mid + 1, hi, left, right)
    build(1, 0, len(a) - 1)
    answers = []
    for op in data['operations']:
        x, y = op['args']
        if op['type'] == 'set':
            update(1, 0, len(a) - 1, x, y)
        else:
            answers.append(query(1, 0, len(a) - 1, x, y))
    return ' '.join(map(str, answers))`,
  kmp: `    text, pattern = data['text'], data['pattern']
    pi = [0] * len(pattern)
    for i in range(1, len(pattern)):
        j = pi[i - 1]
        while j > 0 and pattern[i] != pattern[j]:
            j = pi[j - 1]
        if pattern[i] == pattern[j]:
            j += 1
        pi[i] = j
    j, positions = 0, []
    for i, char in enumerate(text):
        while j > 0 and char != pattern[j]:
            j = pi[j - 1]
        if char == pattern[j]:
            j += 1
        if j == len(pattern):
            positions.append(i - len(pattern) + 1)
            j = pi[j - 1]
    return ' '.join(map(str, positions)) if positions else '-1'`,
  trie: `    children, end = [{}], [0]
    for word in data['words']:
        node = 0
        for char in word:
            if char not in children[node]:
                children[node][char] = len(children)
                children.append({})
                end.append(0)
            node = children[node][char]
        end[node] += 1
    node = 0
    for char in data['query']:
        if char not in children[node]:
            return 'NONE'
        node = children[node][char]
    return 'WORD' if end[node] else 'PREFIX'`,
  gcd: `    a, b = abs(data['a']), abs(data['b'])
    while b:
        a, b = b, a % b
    return str(a)`,
  'fast-power': `    a, exponent, mod = data['a'], data['b'], data['mod']
    a %= mod
    result = 1 % mod
    while exponent:
        if exponent & 1:
            result = result * a % mod
        a = a * a % mod
        exponent //= 2
    return str(result)`,
  sieve: `    n = data['limit']
    composite = [False] * (n + 1)
    composite[0] = composite[1] = True
    p = 2
    while p * p <= n:
        if not composite[p]:
            for value in range(p * p, n + 1, p):
                composite[value] = True
        p += 1
    return ' '.join(str(i) for i in range(2, n + 1) if not composite[i])`,
  'prefix-sum': `    prefix = [0]
    for value in data['values']:
        prefix.append(prefix[-1] + value)
    answers = [prefix[right + 1] - prefix[left] for left, right in data['queries']]
    return ' '.join(map(str, answers))`,
  'interval-greedy': `    intervals = sorted(data['intervals'], key=lambda item: (item['end'], item['start'], item['id']))
    last_end, answer = float('-inf'), 0
    for item in intervals:
        if item['start'] >= last_end:
            answer += 1
            last_end = item['end']
    return str(answer)`,
};
const cppDSU = `struct DSU {
    vector<int> parent, size;
    DSU(int n): parent(n), size(n, 1) { iota(parent.begin(), parent.end(), 0); }
    int find(int x) { return parent[x] == x ? x : parent[x] = find(parent[x]); }
    bool unite(int a, int b) {
        a = find(a); b = find(b);
        if (a == b) return false;
        if (size[a] < size[b]) swap(a, b);
        parent[b] = a; size[a] += size[b]; return true;
    }
};`;
const cppSegment = `struct SegmentTree {
    int n; vector<long long> tree;
    SegmentTree(const vector<long long>& a): n(a.size()), tree(4 * n) { build(1, 0, n - 1, a); }
    void build(int p, int l, int r, const vector<long long>& a) {
        if (l == r) { tree[p] = a[l]; return; }
        int m = (l + r) / 2;
        build(p * 2, l, m, a); build(p * 2 + 1, m + 1, r, a);
        tree[p] = tree[p * 2] + tree[p * 2 + 1];
    }
    void setValue(int p, int l, int r, int i, long long v) {
        if (l == r) { tree[p] = v; return; }
        int m = (l + r) / 2;
        if (i <= m) setValue(p * 2, l, m, i, v);
        else setValue(p * 2 + 1, m + 1, r, i, v);
        tree[p] = tree[p * 2] + tree[p * 2 + 1];
    }
    long long sum(int p, int l, int r, int ql, int qr) {
        if (qr < l || r < ql) return 0;
        if (ql <= l && r <= qr) return tree[p];
        int m = (l + r) / 2;
        return sum(p * 2, l, m, ql, qr) + sum(p * 2 + 1, m + 1, r, ql, qr);
    }
};`;
const cppBodies: Record<ContestId, string> = {
  dfs: `    vector<int> visited(n), order;
    function<void(int)> dfs = [&](int u) {
        visited[u] = 1; order.push_back(u);
        for (int v : graph[u]) if (!visited[v]) dfs(v);
    };
    dfs(start); printList(order);`,
  bfs: `    vector<int> distance(n, -1); queue<int> q;
    distance[start] = 0; q.push(start);
    while (!q.empty()) {
        int u = q.front(); q.pop();
        for (int v : graph[u]) if (distance[v] == -1) {
            distance[v] = distance[u] + 1; q.push(v);
        }
    }
    cout << distance[target] << '\\n';`,
  dijkstra: `    const long long INF = LLONG_MAX / 4;
    vector<long long> distance(n, INF);
    priority_queue<pair<long long,int>, vector<pair<long long,int>>, greater<pair<long long,int>>> heap;
    distance[start] = 0; heap.push({0, start});
    while (!heap.empty()) {
        long long d = heap.top().first; int u = heap.top().second; heap.pop();
        if (d != distance[u]) continue;
        for (auto edge : graph[u]) {
            int v = edge.first; long long weight = edge.second;
            if (d + weight < distance[v]) {
                distance[v] = d + weight; heap.push({distance[v], v});
            }
        }
    }
    cout << (distance[target] == INF ? -1 : distance[target]) << '\\n';`,
  topological: `    vector<int> degree(n), order; queue<int> q;
    for (int u = 0; u < n; ++u) for (int v : graph[u]) ++degree[v];
    for (int i = 0; i < n; ++i) if (degree[i] == 0) q.push(i);
    while (!q.empty()) {
        int u = q.front(); q.pop(); order.push_back(u);
        for (int v : graph[u]) if (--degree[v] == 0) q.push(v);
    }
    if ((int)order.size() != n) cout << "CYCLE\\n";
    else printList(order);`,
  kruskal: `    sort(edges.begin(), edges.end(), [](const Edge& a, const Edge& b) {
        return tie(a.w, a.u, a.v) < tie(b.w, b.u, b.v);
    });
    DSU dsu(n); long long total = 0; int count = 0;
    for (auto e : edges) if (dsu.unite(e.u, e.v)) { total += e.w; ++count; }
    if (count != n - 1) cout << "DISCONNECTED\\n";
    else cout << total << '\\n';`,
  backtrack: `    vector<int> used(a.size()); vector<long long> path;
    vector<vector<long long>> answers;
    function<void()> dfs = [&]() {
        if (path.size() == a.size()) { answers.push_back(path); return; }
        for (int i = 0; i < (int)a.size(); ++i) if (!used[i]) {
            used[i] = 1; path.push_back(a[i]); dfs();
            path.pop_back(); used[i] = 0;
        }
    };
    dfs(); cout << answers.size() << '\\n';`,
  knapsack: `    vector<vector<long long>> dp(items.size() + 1, vector<long long>(capacity + 1));
    for (int i = 1; i <= (int)items.size(); ++i) for (int c = 0; c <= capacity; ++c) {
        dp[i][c] = dp[i - 1][c];
        int weight = items[i - 1].first; long long value = items[i - 1].second;
        if (weight <= c) dp[i][c] = max(dp[i][c], dp[i - 1][c - weight] + value);
    }
    cout << dp.back()[capacity] << '\\n';`,
  lis: `    vector<int> dp(a.size(), 1);
    for (int i = 0; i < (int)a.size(); ++i) for (int j = 0; j < i; ++j)
        if (a[j] < a[i]) dp[i] = max(dp[i], dp[j] + 1);
    cout << *max_element(dp.begin(), dp.end()) << '\\n';`,
  'union-find': `    DSU dsu(n); vector<int> answers;
    for (auto op : operations) {
        if (op.type == "union") dsu.unite(op.x, (int)op.y);
        else if (op.type == "find") answers.push_back(dsu.find(op.x));
        else answers.push_back(dsu.find(op.x) == dsu.find((int)op.y));
    }
    printList(answers);`,
  fenwick: `    vector<long long> tree(n + 1), answers;
    auto add = [&](int i, long long delta) { for (; i <= n; i += i & -i) tree[i] += delta; };
    auto prefix = [&](int i) { long long s = 0; for (; i > 0; i -= i & -i) s += tree[i]; return s; };
    for (int i = 1; i <= n; ++i) add(i, a[i - 1]);
    for (auto op : operations) {
        if (op.type == "add") add(op.x, op.y);
        else if (op.type == "sum") answers.push_back(prefix(op.x));
        else answers.push_back(prefix((int)op.y) - prefix(op.x - 1));
    }
    printList(answers);`,
  'segment-tree': `    SegmentTree tree(a); vector<long long> answers;
    for (auto op : operations) {
        if (op.type == "set") tree.setValue(1, 0, tree.n - 1, op.x, op.y);
        else answers.push_back(tree.sum(1, 0, tree.n - 1, op.x, (int)op.y));
    }
    printList(answers);`,
  kmp: `    vector<int> pi(pattern.size()), positions;
    for (int i = 1; i < (int)pattern.size(); ++i) {
        int j = pi[i - 1];
        while (j > 0 && pattern[i] != pattern[j]) j = pi[j - 1];
        if (pattern[i] == pattern[j]) ++j;
        pi[i] = j;
    }
    for (int i = 0, j = 0; i < (int)text.size(); ++i) {
        while (j > 0 && text[i] != pattern[j]) j = pi[j - 1];
        if (text[i] == pattern[j]) ++j;
        if (j == (int)pattern.size()) { positions.push_back(i - j + 1); j = pi[j - 1]; }
    }
    if (positions.empty()) cout << "-1\\n"; else printList(positions);`,
  trie: `    vector<map<char,int>> children(1); vector<int> ends(1);
    for (const string& word : words) {
        int node = 0;
        for (char c : word) {
            if (!children[node].count(c)) {
                children[node][c] = children.size();
                children.push_back(map<char,int>()); ends.push_back(0);
            }
            node = children[node][c];
        }
        ++ends[node];
    }
    int node = 0; bool missing = false;
    for (char c : query) {
        if (!children[node].count(c)) { missing = true; break; }
        node = children[node][c];
    }
    cout << (missing ? "NONE" : ends[node] ? "WORD" : "PREFIX") << '\\n';`,
  gcd: `    while (b != 0) { long long remainder = a % b; a = b; b = remainder; }
    cout << a << '\\n';`,
  'fast-power': `    a %= mod; long long result = 1 % mod;
    while (b > 0) {
        if (b & 1) result = result * a % mod;
        a = a * a % mod; b /= 2;
    }
    cout << result << '\\n';`,
  sieve: `    vector<bool> composite(limit + 1); composite[0] = composite[1] = true;
    for (int p = 2; 1LL * p * p <= limit; ++p) if (!composite[p])
        for (long long value = 1LL * p * p; value <= limit; value += p) composite[value] = true;
    vector<int> primes;
    for (int i = 2; i <= limit; ++i) if (!composite[i]) primes.push_back(i);
    printList(primes);`,
  'prefix-sum': `    vector<long long> prefix(a.size() + 1), answers;
    for (int i = 0; i < (int)a.size(); ++i) prefix[i + 1] = prefix[i] + a[i];
    for (auto interval : queries) answers.push_back(prefix[interval.second + 1] - prefix[interval.first]);
    printList(answers);`,
  'interval-greedy': `    sort(intervals.begin(), intervals.end(), [](const Interval& a, const Interval& b) {
        return tie(a.end, a.start, a.id) < tie(b.end, b.start, b.id);
    });
    long long last = LLONG_MIN; int answer = 0;
    for (auto item : intervals) if (item.start >= last) { ++answer; last = item.end; }
    cout << answer << '\\n';`,
};
function cppData(input: ContestInput): string {
  if (input.kind === 'graph') {
    const edgeData = input.edges.map((e) => `{${e.from}, ${e.to}, ${e.weight}}`).join(', ');
    return `    int n = ${input.n}, start = ${input.start}, target = ${input.target};\n    struct Edge { int u, v; long long w; };\n    vector<Edge> edges = {${edgeData}};`;
  }
  if (input.kind === 'array' || input.kind === 'prefix' || input.kind === 'structure') {
    const a = `    vector<long long> a = {${input.values.join(', ')}};`;
    if (input.kind === 'prefix')
      return (
        a +
        `\n    vector<pair<int,int>> queries = {${input.queries.map((p) => `{${p.join(', ')}}`).join(', ')}};`
      );
    if (input.kind === 'structure')
      return (
        a +
        `\n    int n = ${input.n};\n    struct Operation { string type; int x; long long y; };\n    vector<Operation> operations = {${input.operations.map((op) => `{${JSON.stringify(op.type)}, ${op.args[0]}, ${op.args[1] ?? 0}}`).join(', ')}};`
      );
    return a;
  }
  if (input.kind === 'knapsack')
    return `    int capacity = ${input.capacity};\n    vector<pair<int,long long>> items = {${input.items.map((item) => `{${item.weight}, ${item.value}}`).join(', ')}};`;
  if (input.kind === 'text')
    return `    string text = ${JSON.stringify(input.text)}, pattern = ${JSON.stringify(input.pattern)};`;
  if (input.kind === 'trie')
    return `    vector<string> words = {${input.words.map((w) => JSON.stringify(w)).join(', ')}};\n    string query = ${JSON.stringify(input.query)};`;
  if (input.kind === 'math')
    return `    long long a = ${input.a}, b = ${input.b}, mod = ${input.mod};\n    int limit = ${input.limit};`;
  return `    struct Interval { int start, end, id; };\n    vector<Interval> intervals = {${input.intervals.map((item) => `{${item.start}, ${item.end}, ${item.id}}`).join(', ')}};`;
}
export function contestCode(id: ContestId, language: 'cpp' | 'python', input: ContestInput) {
  if (language === 'python')
    return `# Python 3: current demonstration parameters\nimport json\n\n${['union-find', 'kruskal'].includes(id) ? pyDSU + '\n' : ''}def solve(data):\n${pyBodies[id]}\n\nDATA = json.loads(${JSON.stringify(JSON.stringify(input))})\nprint(solve(DATA))\n`;
  const graph =
    input.kind === 'graph' && id !== 'kruskal'
      ? id === 'dijkstra'
        ? `\n    vector<vector<pair<int,long long>>> graph(n);\n    for (auto e : edges) graph[e.u].push_back({e.v, e.w});`
        : `\n    vector<vector<int>> graph(n);\n    for (auto e : edges) { graph[e.u].push_back(e.v); ${input.directed ? '' : 'graph[e.v].push_back(e.u);'} }\n    for (auto& row : graph) sort(row.begin(), row.end());`
      : '';
  return `// C++14 or later: replace the parameter block with the problem's input.\n#include <bits/stdc++.h>\nusing namespace std;\n\ntemplate<class T> void printList(const vector<T>& values) {\n    for (int i = 0; i < (int)values.size(); ++i) { if (i) cout << ' '; cout << values[i]; }\n    cout << '\\n';\n}\n${['union-find', 'kruskal'].includes(id) ? '\n' + cppDSU + '\n' : ''}${id === 'segment-tree' ? '\n' + cppSegment + '\n' : ''}\nint main() {\n${cppData(input)}${graph}\n${cppBodies[id]}\n    return 0;\n}\n`;
}

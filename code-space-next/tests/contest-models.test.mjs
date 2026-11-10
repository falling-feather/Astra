import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseContestInput } from '../src/contest/input.ts';
import { solveContest } from '../src/contest/solve.ts';
import { contestIds } from '../src/contest/types.ts';
import { contestTopics, defaultContestRaw } from '../src/content/contest.ts';
const run = (id, raw) => solveContest(id, parseContestInput(id, raw));
const graph = {
  n: '6',
  edges: '0 1\n0 2\n0 4\n1 3\n2 3\n3 4\n4 5',
  direction: 'undirected',
  start: '0',
  target: '5',
};
test('DFS 真正进入与回退，BFS 在同图按层扩展并找到更短路径', () => {
  const dfs = run('dfs', graph),
    bfs = run('bfs', graph);
  assert.deepEqual(dfs.result.order, [0, 1, 3, 2, 4, 5]);
  assert.deepEqual(bfs.result.order, [0, 1, 2, 4, 3, 5]);
  assert.deepEqual(dfs.result.path, [0, 1, 3, 4, 5]);
  assert.deepEqual(bfs.result.path, [0, 4, 5]);
  assert.equal(bfs.output, '2');
  assert.equal(new Set(dfs.result.order).size, 6);
  assert.ok(dfs.frames.some((f) => f.phase === 'backtrack'));
  const q = bfs.frames.filter((f) => f.phase === 'enqueue');
  for (const f of q) {
    const queue = f.panels.find((p) => p.kind === 'frontier').values;
    assert.equal(queue.length, new Set(queue).size);
  }
});
test('遍历只覆盖起点可达部分，循环和自环不会无限入队', () => {
  const raw = { n: '4', edges: '0 0\n0 1\n1 0\n2 3', direction: 'directed', start: '0', target: '3' };
  assert.deepEqual(run('dfs', raw).result.order, [0, 1]);
  assert.equal(run('bfs', raw).output, '-1');
});
test('Dijkstra 的松弛与过期队列处理给出正确最短路', () => {
  const result = run('dijkstra', {
    n: '6',
    edges: '0 1 4\n0 2 1\n2 1 2\n1 3 1\n2 3 5\n3 4 3\n4 5 1',
    start: '0',
    target: '5',
  });
  assert.equal(result.output, '8');
  assert.deepEqual(result.result.path, [0, 2, 1, 3, 4, 5]);
  assert.ok(result.frames.some((f) => f.phase === 'stale'));
  assert.throws(
    () => parseContestInput('dijkstra', { n: '2', edges: '0 1 -1', start: '0', target: '1' }),
    /权值/
  );
});
test('Kahn 序满足依赖；有向环与自环被明确识别', () => {
  const raw = { n: '5', edges: '0 2\n1 2\n2 3\n1 4' };
  const result = run('topological', raw);
  const order = result.result.order;
  for (const [a, b] of [
    [0, 2],
    [1, 2],
    [2, 3],
    [1, 4],
  ])
    assert.ok(order.indexOf(a) < order.indexOf(b));
  assert.equal(run('topological', { n: '3', edges: '0 1\n1 2\n2 0' }).output, 'CYCLE');
  assert.equal(run('topological', { n: '1', edges: '0 0' }).output, 'CYCLE');
});
test('Kruskal 跳过成环边，断图输出与森林结果明确区分', () => {
  assert.equal(run('kruskal', { n: '4', edges: '0 1 1\n1 2 2\n0 2 4\n2 3 3\n0 3 10' }).output, '6');
  const forest = run('kruskal', { n: '4', edges: '0 1 1\n2 3 2' });
  assert.equal(forest.output, 'DISCONNECTED');
  assert.equal(forest.result.weight, 3);
});
test('图输入拒绝超界顶点与含权的无权图输入，允许空边集', () => {
  assert.throws(() => parseContestInput('bfs', { ...graph, edges: '0 6' }));
  assert.throws(() => parseContestInput('bfs', { ...graph, edges: '0 1 4' }), /无权图/);
  assert.equal(
    run('bfs', { n: '1', edges: '', direction: 'undirected', start: '0', target: '0' }).output,
    '0'
  );
});

for (const id of contestIds)
  test(`${contestTopics[id].name} 有实际步骤、完整内容与来源`, () => {
    const result = run(id, defaultContestRaw(id));
    assert.ok(result.frames.length > 1);
    assert.ok(result.frames.length <= 5000);
    assert.ok(result.frames.every((f) => f.panels.length && f.title && f.explanation));
    assert.ok(new URL(contestTopics[id].source.url).hostname === 'oi-wiki.org');
    assert.equal(contestTopics[id].quiz.length, 3);
    for (const q of contestTopics[id].quiz) assert.ok(q.choices[q.answer] && q.explanation);
    for (const example of contestTopics[id].examples) {
      const applied = run(id, { ...defaultContestRaw(id), ...example.fields });
      assert.ok(applied.frames.length > 1 && applied.frames.length <= 5000);
      assert.equal(applied.frames.at(-1).phase, 'end');
    }
  });
test('背包数值与独立枚举子集一致，单件不能重复使用', () => {
  const items = [
    [2, 3],
    [3, 4],
    [4, 5],
    [5, 8],
  ];
  for (let capacity = 1; capacity <= 12; capacity++) {
    let best = 0;
    for (let mask = 0; mask < 1 << items.length; mask++) {
      let w = 0,
        v = 0;
      items.forEach((p, i) => {
        if (mask & (1 << i)) {
          w += p[0];
          v += p[1];
        }
      });
      if (w <= capacity) best = Math.max(best, v);
    }
    const result = run('knapsack', {
      capacity: String(capacity),
      items: items.map((p) => p.join(' ')).join('\n'),
    });
    assert.equal(Number(result.output), best);
    assert.ok(result.result.usedWeight <= capacity);
  }
  assert.equal(run('knapsack', { capacity: '4', items: '2 3' }).output, '3');
});
test('严格 LIS 不把相等值或连续性条件混入状态', () => {
  for (const a of [
    [2, 2, 2],
    [3, 1, 2, 5, 4, 6],
    [-2, -1, 0],
    [5, 4, 3, 2],
  ]) {
    let best = 0;
    for (let m = 0; m < 1 << a.length; m++) {
      const seq = a.filter((_, i) => m & (1 << i));
      if (seq.every((n, i) => i === 0 || seq[i - 1] < n)) best = Math.max(best, seq.length);
    }
    const result = run('lis', { values: a.join(',') });
    assert.equal(Number(result.output), best);
    assert.equal(result.result.sequence.length, best);
  }
});
test('回溯确实枚举全部排列并在结束时恢复 used', () => {
  const result = run('backtrack', { values: '1,2,3,4' });
  assert.equal(result.output, '24');
  assert.equal(new Set(result.result.solutions.map((a) => a.join(','))).size, 24);
  const used = result.frames.at(-1).panels.find((p) => p.title === 'used 标记').values;
  assert.deepEqual(used, [0, 0, 0, 0]);
  assert.ok(result.frames.some((f) => f.phase === 'undo'));
  assert.equal(run('backtrack', { values: '1,2,3,4,5' }).output, '120');
  assert.throws(() => parseContestInput('backtrack', { values: '1,1,2' }), /重复/);
});
test('并查集压缩真实父指针，重复合并不重复增加大小', () => {
  const result = run('union-find', {
    n: '4',
    operations: 'union 0 1\nunion 2 3\nunion 0 2\nfind 3\nunion 1 3\nsame 0 3',
  });
  assert.equal(result.output, '0 1');
  assert.equal(result.result.parent[3], 0);
  assert.equal(result.result.size[0], 4);
  assert.ok(result.frames.some((f) => f.phase === 'compress'));
});
test('树状数组的更新、区间和与 sum(0) 使用一致的 1-based 语义', () => {
  const result = run('fenwick', { values: '2,1,3,4', operations: 'sum 4\nadd 2 3\nsum 4\nrange 2 4\nsum 0' });
  assert.equal(result.output, '10 13 11 0');
  assert.deepEqual(result.result.values, [2, 4, 3, 4]);
  assert.throws(() => parseContestInput('fenwick', { values: '1,2', operations: 'add 0 1' }));
});
test('线段树单点赋值后区间值正确，重复赋值不会变成增加', () => {
  const result = run('segment-tree', {
    values: '2,1,3,4',
    operations: 'sum 1 3\nset 2 8\nsum 1 3\nset 2 8\nsum 0 3',
  });
  assert.equal(result.output, '8 13 15');
  assert.equal(result.result.rootSum, 15);
  assert.ok(result.frames.some((f) => f.phase === 'cover'));
});
test('KMP 保留重叠匹配，前缀函数与匹配位置不是同一量', () => {
  const result = run('kmp', { text: 'ABABABA', pattern: 'ABA' });
  assert.equal(result.output, '0 2 4');
  assert.deepEqual(result.result.prefix, [0, 0, 1]);
  for (const [text, pattern] of [
    ['AAAAA', 'AA'],
    ['AAAB', 'AAB'],
    ['ABC', 'ABCD'],
    ['abABab', 'AB'],
  ]) {
    const expected = [];
    for (let i = 0; i + pattern.length <= text.length; i++)
      if (text.slice(i, i + pattern.length) === pattern) expected.push(i);
    assert.equal(run('kmp', { text, pattern }).output, expected.length ? expected.join(' ') : '-1');
  }
});
test('Trie 区分完整词、前缀与不存在，重复插入只增加终点次数', () => {
  const words = 'app\napple\napp';
  assert.equal(run('trie', { words, query: 'ap' }).output, 'PREFIX');
  assert.equal(run('trie', { words, query: 'bat' }).output, 'NONE');
  const result = run('trie', { words, query: 'app' });
  assert.equal(result.output, 'WORD');
  assert.ok(result.result.nodes.some((n) => n.end === 2));
});
test('数论边界与精确模幂不受浮点乘法影响', () => {
  assert.equal(run('gcd', { a: '0', b: '18' }).output, '18');
  assert.equal(run('gcd', { a: '0', b: '0' }).output, '0');
  for (const a of [0, 3, 999999999])
    for (const b of [0, 1, 7]) {
      const mod = 1000000000;
      assert.equal(
        run('fast-power', { a: String(a), b: String(b), mod: String(mod) }).output,
        String(BigInt(a) ** BigInt(b) % BigInt(mod))
      );
    }
  assert.equal(run('fast-power', { a: '7', b: '1000000000', mod: '13' }).output, '9');
  assert.equal(run('fast-power', { a: '0', b: '0', mod: '1' }).output, '0');
  const primes = run('sieve', { limit: '49' }).result;
  assert.ok(!primes.includes(49));
  assert.deepEqual(primes, [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47]);
});
test('前缀和包括右端点，首项和负数查询无需特殊错位', () => {
  assert.equal(run('prefix-sum', { values: '2,-1,3', queries: '0 0\n0 2\n1 1' }).output, '2 4 -1');
});
test('区间贪心允许首尾相接，并与枚举最优数量一致', () => {
  const intervals = [
    [0, 10],
    [1, 3],
    [3, 5],
    [5, 7],
    [2, 6],
    [7, 9],
  ];
  let best = 0;
  for (let m = 0; m < 1 << intervals.length; m++) {
    const chosen = intervals.filter((_, i) => m & (1 << i)).sort((a, b) => a[0] - b[0]);
    if (chosen.every((p, i) => i === 0 || chosen[i - 1][1] <= p[0])) best = Math.max(best, chosen.length);
  }
  assert.equal(
    Number(run('interval-greedy', { intervals: intervals.map((p) => p.join(' ')).join('\n') }).output),
    best
  );
});
test('已生成的图、树和矩阵快照不被后续状态写入污染', () => {
  const result = run('knapsack', defaultContestRaw('knapsack'));
  const first = result.frames[0].panels.find((p) => p.kind === 'matrix');
  assert.equal(first.values[1][1], null);
  const last = result.frames.at(-1).panels.find((p) => p.kind === 'matrix');
  last.values[1][1] = 999;
  assert.equal(first.values[1][1], null);
  const bfs = run('bfs', graph);
  assert.deepEqual(bfs.frames[0].panels.find((p) => p.kind === 'frontier').values, [0]);
});

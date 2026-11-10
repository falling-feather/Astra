import type { ContestId, ContestInput, Operation } from './types.ts';
export type RawInput = Record<string, string>;
function integer(text: string | undefined, min: number, max: number, label: string) {
  if (!text || !/^[-]?\d+$/.test(text.trim())) throw new Error(`${label}需要是完整整数。`);
  const n = Number(text);
  if (!Number.isSafeInteger(n) || n < min || n > max) throw new Error(`${label}范围为 ${min}—${max}。`);
  return n;
}
function numbers(text: string | undefined, minCount: number, maxCount: number, label = '数据') {
  const parts = (text || '')
    .trim()
    .split(/[,，\s]+/)
    .filter(Boolean);
  if (parts.length < minCount || parts.length > maxCount)
    throw new Error(`${label}需要 ${minCount}—${maxCount} 个整数。`);
  return parts.map((p) => integer(p, -99, 99, label));
}
function lines(text: string | undefined, max: number, label: string) {
  const result = (text || '')
    .split(/\n|;/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!result.length || result.length > max) throw new Error(`${label}需要 1—${max} 行。`);
  return result;
}
function pair(line: string, label: string, min: number, max: number) {
  const parts = line.split(/[,，\s]+/).filter(Boolean);
  if (parts.length !== 2) throw new Error(`${label}每行需要两个整数。`);
  return parts.map((p) => integer(p, min, max, label)) as [number, number];
}
export function parseContestInput(id: ContestId, raw: RawInput): ContestInput {
  if (['dfs', 'bfs', 'dijkstra', 'topological', 'kruskal'].includes(id)) {
    const n = integer(raw.n, 1, 12, '顶点数'),
      weighted = id === 'dijkstra' || id === 'kruskal';
    const directed =
      id === 'topological' ||
      id === 'dijkstra' ||
      (['dfs', 'bfs'].includes(id) && raw.direction === 'directed');
    if (['dfs', 'bfs'].includes(id) && !['directed', 'undirected'].includes(raw.direction))
      throw new Error('请选择有向图或无向图。');
    const edgeLines = (raw.edges || '')
      .split(/\n|;/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (edgeLines.length > 30) throw new Error('图演示最多 30 条边。');
    const edges = edgeLines.map((line, i) => {
      const parts = line.split(/[,，\s]+/).filter(Boolean);
      if (parts.length !== (weighted ? 3 : 2))
        throw new Error(weighted ? '每条边格式为：起点 终点 权值。' : '无权图每条边格式为：起点 终点。');
      return {
        id: `e${i}`,
        from: integer(parts[0], 0, n - 1, '起点'),
        to: integer(parts[1], 0, n - 1, '终点'),
        weight: weighted ? integer(parts[2], id === 'kruskal' ? -99 : 0, 99, '权值') : 1,
      };
    });
    return {
      kind: 'graph',
      n,
      edges,
      directed,
      weighted,
      start: integer(raw.start ?? '0', 0, n - 1, '搜索起点'),
      target: integer(raw.target ?? String(n - 1), 0, n - 1, '目标顶点'),
    };
  }
  if (id === 'backtrack' || id === 'lis') {
    const values = numbers(raw.values, 1, id === 'backtrack' ? 5 : 14);
    if (id === 'backtrack' && new Set(values).size !== values.length)
      throw new Error('此全排列演示使用互不相同的元素，重复元素需要额外去重策略。');
    return { kind: 'array', values };
  }
  if (id === 'knapsack') {
    const capacity = integer(raw.capacity, 1, 16, '容量');
    const items = lines(raw.items, 8, '物品').map((line) => {
      const [w, v] = pair(line, '物品的重量与价值', 0, 99);
      if (w === 0) throw new Error('演示物品的重量必须大于 0。');
      return { weight: w, value: v };
    });
    return { kind: 'knapsack', items, capacity };
  }
  if (['union-find', 'fenwick', 'segment-tree'].includes(id)) {
    const values = id === 'union-find' ? [] : numbers(raw.values, 1, 12);
    const n = id === 'union-find' ? integer(raw.n, 1, 10, '元素数') : values.length;
    const operations = lines(raw.operations, 10, '操作').map((line) => {
      const parts = line.split(/\s+/);
      const type = parts[0] as Operation['type'];
      let args: number[];
      if (id === 'union-find') {
        if (!['union', 'find', 'same'].includes(type) || parts.length !== (type === 'find' ? 2 : 3))
          throw new Error('并查集操作：union a b、find a、same a b（下标从 0 开始）。');
        args = parts.slice(1).map((s) => integer(s, 0, n - 1, '元素下标'));
      } else if (id === 'fenwick') {
        if (!['add', 'sum', 'range'].includes(type) || parts.length !== (type === 'sum' ? 2 : 3))
          throw new Error('树状数组操作：add i delta、sum r、range l r（位置从 1 开始）。');
        args =
          type === 'add'
            ? [integer(parts[1], 1, n, '更新位置'), integer(parts[2], -99, 99, '增量')]
            : parts.slice(1).map((s) => integer(s, type === 'sum' ? 0 : 1, n, '查询位置'));
        if (type === 'range' && args[0] > args[1]) throw new Error('查询左端点不能大于右端点。');
      } else {
        if (!['set', 'sum'].includes(type) || parts.length !== 3)
          throw new Error('线段树操作：set i value、sum l r（下标从 0 开始）。');
        args =
          type === 'set'
            ? [integer(parts[1], 0, n - 1, '修改位置'), integer(parts[2], -99, 99, '新值')]
            : parts.slice(1).map((s) => integer(s, 0, n - 1, '查询下标'));
        if (type === 'sum' && args[0] > args[1]) throw new Error('查询左端点不能大于右端点。');
      }
      return { type, args };
    });
    return { kind: 'structure', n, values, operations };
  }
  if (id === 'kmp') {
    const text = raw.text ?? '',
      pattern = raw.pattern ?? '';
    if (
      !text ||
      text.length > 48 ||
      !pattern ||
      pattern.length > 12 ||
      !/^[\x20-\x7e]+$/.test(text + pattern)
    )
      throw new Error('文本为 1—48 个可见英文字符，模式为 1—12 个，区分大小写。');
    return { kind: 'text', text, pattern };
  }
  if (id === 'trie') {
    const words = (raw.words || '')
        .trim()
        .split(/[\s,，]+/)
        .filter(Boolean),
      query = raw.query || '';
    if (
      !words.length ||
      words.length > 8 ||
      words.some((w) => !/^[a-z]{1,8}$/.test(w)) ||
      words.reduce((n, w) => n + w.length, 0) > 40 ||
      !/^[a-z]{1,8}$/.test(query)
    )
      throw new Error('输入 1—8 个小写英文单词，每词最多 8 字母，总长度不超过 40；查询串也用小写字母。');
    return { kind: 'trie', words, query };
  }
  if (id === 'gcd')
    return {
      kind: 'math',
      a: integer(raw.a, 0, 1000000000, 'a'),
      b: integer(raw.b, 0, 1000000000, 'b'),
      mod: 1,
      limit: 0,
    };
  if (id === 'fast-power')
    return {
      kind: 'math',
      a: integer(raw.a, 0, 1000000000, '底数'),
      b: integer(raw.b, 0, 1000000000, '指数'),
      mod: integer(raw.mod, 1, 1000000000, '模数'),
      limit: 0,
    };
  if (id === 'sieve')
    return { kind: 'math', a: 0, b: 0, mod: 1, limit: integer(raw.limit, 2, 120, '筛选上限') };
  if (id === 'prefix-sum') {
    const values = numbers(raw.values, 1, 14);
    const queries = lines(raw.queries, 8, '查询').map((line) => {
      const p = pair(line, '闭区间下标', 0, values.length - 1);
      if (p[0] > p[1]) throw new Error('左下标不能大于右下标。');
      return p;
    });
    return { kind: 'prefix', values, queries };
  }
  const intervals = lines(raw.intervals, 8, '区间').map((line, i) => {
    const [start, end] = pair(line, '活动起止时间', 0, 30);
    if (start >= end) throw new Error('开始时间必须早于结束时间。');
    return { id: i, start, end };
  });
  return { kind: 'interval', intervals };
}

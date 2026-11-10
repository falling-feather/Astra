import type { StructureInput, Recorder, ContestResult, ScenePanel } from './types.ts';
import { DisjointSet } from './core.ts';
export function solveDSU(input: StructureInput, r: Recorder): ContestResult {
  const dsu = new DisjointSet(input.n),
    answers: number[] = [];
  let operation = '初始化',
    compressions = 0;
  const add = (phase: string, title: string, explanation: string, current = -1) =>
    r.add({
      phase,
      title,
      explanation,
      metrics: [
        {
          label: '连通分量',
          value: new Set(
            dsu.parent.map((_, i) => {
              let p = i;
              while (dsu.parent[p] !== p) p = dsu.parent[p];
              return p;
            })
          ).size,
        },
        { label: '路径压缩写入', value: compressions },
      ],
      panels: [
        {
          kind: 'tree',
          title: '父指针森林（箭头指向父节点）',
          nodes: dsu.parent.map((p, i) => ({
            id: `d${i}`,
            label: String(i),
            parent: p === i ? undefined : `d${p}`,
            detail: p === i ? `根 · size=${dsu.size[i]}` : `p=${p}`,
            state: i === current ? 'current' : p === i ? 'chosen' : undefined,
          })),
          edges: dsu.parent.flatMap((p, i) =>
            p === i
              ? []
              : [
                  {
                    id: `d${i}-${p}`,
                    from: `d${i}`,
                    to: `d${p}`,
                    directed: true,
                    state: i === current ? 'current' : undefined,
                  },
                ]
          ),
        },
        {
          kind: 'table',
          title: operation,
          columns: ['元素', '父节点', '根上的大小'],
          rows: dsu.parent.map((p, i) => [i, p, p === i ? dsu.size[i] : '—']),
          activeRow: current,
        },
        { kind: 'row', title: '查询依次返回的结果', values: answers },
      ],
    });
  const trace = (node: number, phase: 'walk' | 'compress') => {
    if (phase === 'compress') compressions++;
    add(
      phase,
      phase === 'compress' ? `将 ${node} 直接连到根` : `沿父指针访问 ${node}`,
      phase === 'compress'
        ? '压缩路径，后续查询更快；集合关系不变。'
        : '查找代表元，不要求代表元就是集合最小元素。',
      node
    );
  };
  add('start', '每个元素先独立成一个集合', '根节点的父节点是自己。');
  for (const op of input.operations) {
    operation = `${op.type} ${op.args.join(' ')}`;
    const [a, b] = op.args;
    if (op.type === 'union') {
      const changed = dsu.union(a, b, trace);
      add(
        'union',
        changed ? '按大小合并两个集合' : '两个元素已经同属一组',
        changed ? '将较小集合的根连接到较大集合的根。' : '不重复累加集合大小。'
      );
    } else if (op.type === 'find') {
      const root = dsu.find(a, trace);
      answers.push(root);
      add('answer', `find(${a}) = ${root}`, '返回本实现的代表元。', a);
    } else {
      const same = dsu.find(a, trace) === dsu.find(b, trace);
      answers.push(same ? 1 : 0);
      add('answer', same ? '两个元素已连通' : '两个元素尚未连通', '比较代表元是否相同。');
    }
  }
  add('end', '并查集操作完成', '路径压缩和按大小合并只改变内部结构，不改变查询的集合语义。');
  return {
    frames: r.frames,
    output: answers.join(' '),
    summary: 'find / same 查询结果',
    result: { parent: dsu.parent, size: dsu.size, answers },
  };
}
export function solveFenwick(input: StructureInput, r: Recorder): ContestResult {
  const a = [...input.values],
    n = a.length,
    bit = Array(n + 1).fill(0) as number[],
    answers: number[] = [];
  let operation = '初始化',
    acc = 0,
    path: number[] = [],
    steps = 0;
  const low = (x: number) => x & -x;
  for (let i = 1; i <= n; i++) for (let j = i; j <= n; j += low(j)) bit[j] += a[i - 1];
  const add = (phase: string, title: string, explanation: string, current = 0) =>
    r.add({
      phase,
      title,
      explanation,
      metrics: [
        { label: '路径访问', value: steps },
        { label: '本次前缀累计', value: acc },
      ],
      panels: [
        {
          kind: 'row',
          title: '原数组（位置从 1 开始）',
          values: a,
          indexBase: 1,
          active: current ? [current - 1] : [],
        },
        {
          kind: 'row',
          title: '树状数组 tree[i]',
          values: bit.slice(1),
          indexBase: 1,
          active: current ? [current - 1] : [],
        },
        {
          kind: 'table',
          title: operation + ' · lowbit 与覆盖段',
          columns: ['i', 'lowbit(i)', '覆盖位置', 'tree[i]'],
          rows: bit.slice(1).map((v, k) => {
            const i = k + 1;
            return [i, low(i), `[${i - low(i) + 1},${i}]`, v];
          }),
          activeRow: current - 1,
        },
        { kind: 'row', title: '本次经过的索引', values: path },
        { kind: 'row', title: '已回答的区间和', values: answers },
      ],
    });
  add('start', '由原数组构建树状数组', '每个 tree[i] 保存以 i 结尾、长度为 lowbit(i) 的一段和。');
  const sum = (index: number) => {
    acc = 0;
    path = [];
    for (let i = index; i > 0; i -= low(i)) {
      acc += bit[i];
      path.push(i);
      steps++;
      add('query', `读取 tree[${i}] = ${bit[i]}`, `累计为 ${acc}，接下来 i -= lowbit(i)。`, i);
    }
    return acc;
  };
  for (const op of input.operations) {
    operation = `${op.type} ${op.args.join(' ')}`;
    const [x, y] = op.args;
    if (op.type === 'add') {
      a[x - 1] += y;
      path = [];
      for (let i = x; i <= n; i += low(i)) {
        bit[i] += y;
        path.push(i);
        steps++;
        add('update', `tree[${i}] 增加 ${y}`, '本次修改尚在传播，全部祖先更新完毕后才开始下一条操作。', i);
      }
      add('operation', '本次单点增加已完成', '原数组与树状数组重新一致。');
    } else {
      const right = sum(op.type === 'sum' ? x : y),
        left = op.type === 'sum' ? 0 : sum(x - 1),
        answer = right - left;
      answers.push(answer);
      add(
        'answer',
        `查询结果为 ${answer}`,
        op.type === 'sum'
          ? '前 0 项之和为 0，其他前缀由 lowbit 路径分解得到。'
          : `sum(${y}) − sum(${x - 1}) = ${right} − ${left}。`
      );
    }
  }
  add('end', '树状数组操作完成', '单点增加、前缀和与区间和均按实际 lowbit 路径执行。');
  return {
    frames: r.frames,
    output: answers.join(' '),
    summary: '树状数组查询结果',
    result: { values: a, tree: bit, answers },
  };
}
interface Segment {
  id: number;
  lo: number;
  hi: number;
  sum: number | null;
  parent?: number;
}
export function solveSegment(input: StructureInput, r: Recorder): ContestResult {
  const a = [...input.values],
    nodes = new Map<number, Segment>(),
    answers: number[] = [],
    path: number[] = [],
    covered = new Set<number>();
  let operation = '构建区间树',
    acc = 0,
    visits = 0;
  const add = (phase: string, title: string, explanation: string, current = -1) =>
    r.add({
      phase,
      title,
      explanation,
      metrics: [
        { label: '访问节点', value: visits },
        { label: '查询贡献累计', value: acc },
      ],
      panels: [
        {
          kind: 'tree',
          title: operation,
          nodes: [...nodes.values()].map((node) => ({
            id: `s${node.id}`,
            label: `[${node.lo},${node.hi}]`,
            detail: `Σ=${node.sum === null ? '·' : node.sum}`,
            parent: node.parent === undefined ? undefined : `s${node.parent}`,
            state:
              node.id === current
                ? 'current'
                : covered.has(node.id)
                  ? 'chosen'
                  : path.includes(node.id)
                    ? 'seen'
                    : undefined,
          })),
          edges: [...nodes.values()].flatMap((node) =>
            node.parent === undefined
              ? []
              : [
                  {
                    id: `s${node.parent}-${node.id}`,
                    from: `s${node.parent}`,
                    to: `s${node.id}`,
                    state: path.includes(node.id) ? 'current' : undefined,
                  },
                ]
          ),
        },
        { kind: 'row', title: '原数组（0-based）', values: a, indexBase: 0 },
        { kind: 'row', title: '已回答的区间和', values: answers },
      ],
    });
  const build = (id: number, lo: number, hi: number, parent?: number) => {
    const node: Segment = { id, lo, hi, sum: null, parent };
    nodes.set(id, node);
    if (lo === hi) {
      node.sum = a[lo];
      add('build', `建立叶子 [${lo},${hi}]`, '叶子的和就是这一项的值。', id);
    } else {
      const mid = Math.floor((lo + hi) / 2);
      build(id * 2, lo, mid, id);
      build(id * 2 + 1, mid + 1, hi, id);
      node.sum = nodes.get(id * 2)!.sum! + nodes.get(id * 2 + 1)!.sum!;
      add('pull', `合并区间 [${lo},${hi}]`, '父节点的和等于两个子区间的和。', id);
    }
  };
  build(1, 0, a.length - 1);
  const update = (id: number, index: number, value: number) => {
    const node = nodes.get(id)!;
    path.push(id);
    visits++;
    add('visit', `访问 [${node.lo},${node.hi}]`, '沿包含目标下标的那一个子区间下降。', id);
    if (node.lo === node.hi) {
      a[index] = value;
      node.sum = value;
      add('update', `位置 ${index} 改为 ${value}`, '叶子更新后，逐层重新合并祖先。', id);
    } else {
      const mid = Math.floor((node.lo + node.hi) / 2);
      update(index <= mid ? id * 2 : id * 2 + 1, index, value);
      node.sum = nodes.get(id * 2)!.sum! + nodes.get(id * 2 + 1)!.sum!;
      add('pull', `更新祖先区间和为 ${node.sum}`, '只需修改这条根到叶子的路径。', id);
    }
    path.pop();
  };
  const query = (id: number, l: number, h: number): number => {
    const node = nodes.get(id)!;
    path.push(id);
    visits++;
    if (h < node.lo || l > node.hi) {
      add('skip', `跳过 [${node.lo},${node.hi}]`, '与目标区间不相交，贡献为 0。', id);
      path.pop();
      return 0;
    }
    if (l <= node.lo && node.hi <= h) {
      covered.add(id);
      acc += node.sum!;
      add('cover', `完整采用区间 [${node.lo},${node.hi}]`, '已经完全被查询覆盖，不再向下重复计算。', id);
      path.pop();
      return node.sum!;
    }
    add('split', `继续拆分 [${node.lo},${node.hi}]`, '只有部分覆盖，需要分别求两个子区间的贡献。', id);
    const result = query(id * 2, l, h) + query(id * 2 + 1, l, h);
    add('combine', `这部分返回 ${result}`, '合并左右子树返回的值；完全覆盖节点的贡献不会重复加入。', id);
    path.pop();
    return result;
  };
  for (const op of input.operations) {
    operation = `${op.type} ${op.args.join(' ')}`;
    covered.clear();
    acc = 0;
    const [x, y] = op.args;
    if (op.type === 'set') update(1, x, y);
    else {
      const answer = query(1, x, y);
      answers.push(answer);
      add('answer', `sum(${x},${y}) = ${answer}`, '闭区间 [l,r] 的贡献已经合并完成。');
    }
  }
  add('end', '线段树操作完成', '本页实现单点赋值与区间和，不把未实现的懒标记区间修改混入模板。');
  return {
    frames: r.frames,
    output: answers.join(' '),
    summary: '线段树区间和结果',
    result: { values: a, answers, rootSum: nodes.get(1)!.sum },
  };
}

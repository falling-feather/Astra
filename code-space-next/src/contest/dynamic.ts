import type { ArrayInput, KnapsackInput, Recorder, ContestResult, ScenePanel } from './types.ts';
export function solveKnapsack(input: KnapsackInput, r: Recorder): ContestResult {
  const { items, capacity: W } = input,
    n = items.length,
    dp: (number | null)[][] = Array.from({ length: n + 1 }, (_, i) => Array(W + 1).fill(i === 0 ? 0 : null));
  const take = Array.from({ length: n + 1 }, () => Array(W + 1).fill(false) as boolean[]);
  let transitions = 0;
  const add = (
    phase: string,
    title: string,
    explanation: string,
    active?: [number, number],
    sources?: [number, number][],
    extra: ScenePanel[] = []
  ) =>
    r.add({
      phase,
      title,
      explanation,
      metrics: [
        { label: '已算状态', value: transitions },
        { label: '背包容量', value: W },
      ],
      panels: [
        {
          kind: 'table',
          title: '物品（每件至多使用一次）',
          columns: ['编号', '重量', '价值'],
          rows: items.map((item, i) => [i + 1, item.weight, item.value]),
          activeRow: active ? active[0] - 1 : undefined,
        },
        {
          kind: 'matrix',
          title: 'dp[i][c]：前 i 件物品、容量不超过 c 的最大价值',
          rows: Array.from({ length: n + 1 }, (_, i) => String(i)),
          columns: Array.from({ length: W + 1 }, (_, c) => String(c)),
          values: dp,
          active,
          sources,
          caption: '第 0 行为无物品状态；尚未计算的单元显示 ·。',
        },
        ...extra,
      ],
    });
  add('start', '从不放物品的状态开始', 'dp[0][c] = 0。逐件决定不选或者选当前物品。');
  for (let i = 1; i <= n; i++)
    for (let c = 0; c <= W; c++) {
      const item = items[i - 1],
        skip = dp[i - 1][c]!,
        fits = item.weight <= c,
        choose = fits ? dp[i - 1][c - item.weight]! + item.value : -Infinity;
      dp[i][c] = Math.max(skip, choose);
      take[i][c] = choose > skip;
      transitions++;
      const sources: [number, number][] = [[i - 1, c]];
      if (fits) sources.push([i - 1, c - item.weight]);
      add(
        'transition',
        `计算 dp[${i}][${c}] = ${dp[i][c]}`,
        fits
          ? `不选得到 ${skip}，选它得到 ${choose}；比较的来源都在上一行，不能重复使用当前物品。`
          : '容量不足，只能继承上一行的不选结果。',
        [i, c],
        sources,
        [
          {
            kind: 'formula',
            title: '本次转移',
            expression: fits
              ? `max(${skip}, ${dp[i - 1][c - item.weight]} + ${item.value})`
              : `继承 dp[${i - 1}][${c}]`,
            result: String(dp[i][c]),
          },
        ]
      );
      if (fits)
        r.frames[r.frames.length - 1].prediction = {
          question: '这一格更好的选择是什么？',
          choices: [
            { id: 'take', label: '选当前物品' },
            { id: 'skip', label: '不选（平局也可）' },
          ],
          answer: choose > skip ? 'take' : 'skip',
        };
    }
  let c = W;
  const chosen: number[] = [];
  const cells: [number, number][] = [];
  for (let i = n; i > 0; i--) {
    cells.push([i, c]);
    if (take[i][c]) {
      chosen.unshift(i);
      c -= items[i - 1].weight;
    }
  }
  r.add({
    phase: 'end',
    title: `最大价值为 ${dp[n][W]}`,
    explanation: '根据上一行来源回溯选中的物品。相等方案不一定唯一，本页平局优先不选。',
    metrics: [
      { label: '最优价值', value: dp[n][W]! },
      { label: '使用重量', value: W - c },
    ],
    panels: [
      {
        kind: 'matrix',
        title: '最终 DP 表与回溯路径',
        rows: Array.from({ length: n + 1 }, (_, i) => String(i)),
        columns: Array.from({ length: W + 1 }, (_, j) => String(j)),
        values: dp,
        chosen: cells,
      },
      { kind: 'row', title: '选中物品编号', values: chosen },
    ],
  });
  return {
    frames: r.frames,
    output: String(dp[n][W]),
    summary: '0/1 背包最大价值',
    result: { value: dp[n][W], chosen, usedWeight: W - c },
  };
}
export function solveLIS(input: ArrayInput, r: Recorder): ContestResult {
  const a = input.values,
    n = a.length,
    dp = Array(n).fill(1) as number[],
    parent = Array(n).fill(-1) as number[];
  let checks = 0;
  const add = (phase: string, title: string, explanation: string, i = -1, j = -1) =>
    r.add({
      phase,
      title,
      explanation,
      metrics: [
        { label: '比较候选', value: checks },
        { label: '当前最大长度', value: Math.max(...dp) },
      ],
      panels: [
        {
          kind: 'row',
          title: '原序列（子序列可以不连续）',
          values: a,
          indexBase: 0,
          active: [i, j].filter((x) => x >= 0),
        },
        {
          kind: 'matrix',
          title: '以 i 结尾的最优长度',
          rows: ['数值', 'dp 长度'],
          columns: a.map((_, k) => String(k)),
          values: [a, dp],
          active: i >= 0 ? [1, i] : undefined,
          sources: j >= 0 ? [[1, j]] : undefined,
        },
        { kind: 'row', title: '用于还原的一条最优前驱链', values: parent, indexBase: 0 },
      ],
    });
  add('start', '单个元素本身构成长度 1 的子序列', '这里求严格上升子序列：相等值不能延长。');
  for (let i = 0; i < n; i++)
    for (let j = 0; j < i; j++) {
      checks++;
      const valid = a[j] < a[i],
        better = valid && dp[j] + 1 > dp[i];
      add(
        'compare',
        `尝试从 [${j}] 接到 [${i}]`,
        valid
          ? `候选长度 ${dp[j]} + 1 = ${dp[j] + 1}，${better ? '可以改进' : '无需改动'}当前长度 ${dp[i]}。`
          : `${a[j]} 不小于 ${a[i]}，不能构成严格上升。`,
        i,
        j
      );
      if (better) {
        dp[i] = dp[j] + 1;
        parent[i] = j;
        add('update', `更新 dp[${i}] = ${dp[i]}`, '记住前驱，用于在结束时还原一条实际子序列。', i, j);
      }
    }
  let best = 0;
  for (let i = 1; i < n; i++) if (dp[i] > dp[best]) best = i;
  const indices: number[] = [];
  for (let i = best; i >= 0; i = parent[i]) indices.unshift(i);
  r.add({
    phase: 'end',
    title: `最长严格上升子序列长度 ${dp[best]}`,
    explanation: '显示的是一条最优解，不保证唯一，也不是连续子数组。',
    metrics: [
      { label: '长度', value: dp[best] },
      { label: '候选比较', value: checks },
    ],
    panels: [
      { kind: 'row', title: '原序列中选中的位置', values: a, indexBase: 0, chosen: indices },
      { kind: 'row', title: '还原出的严格上升子序列', values: indices.map((i) => a[i]) },
      { kind: 'row', title: '最终 dp', values: dp, indexBase: 0 },
    ],
  });
  return {
    frames: r.frames,
    output: String(dp[best]),
    summary: '最长严格上升子序列长度',
    result: { length: dp[best], indices, sequence: indices.map((i) => a[i]), dp },
  };
}
export function solveBacktrack(input: ArrayInput, r: Recorder): ContestResult {
  const a = input.values,
    n = a.length,
    path: number[] = [],
    used = Array(n).fill(false) as boolean[],
    solutions: number[][] = [];
  let attempts = 0;
  const add = (phase: string, title: string, explanation: string, current = -1) =>
    r.add({
      phase,
      title,
      explanation,
      metrics: [
        { label: '递归深度', value: path.length },
        { label: '已生成方案', value: solutions.length },
      ],
      panels: [
        {
          kind: 'frontier',
          title: '当前选择路径 / 递归栈',
          mode: 'stack',
          values: path.map((i) => a[i]),
          caption: '向下一层添加选择；回退时撤销最后一个选择。',
        },
        {
          kind: 'row',
          title: '输入元素',
          values: a,
          indexBase: 0,
          active: current < 0 ? [] : [current],
          chosen: used.map((v, i) => (v ? i : -1)).filter((i) => i >= 0),
        },
        { kind: 'row', title: 'used 标记', values: used.map((v) => (v ? 1 : 0)), indexBase: 0 },
        {
          kind: 'table',
          title: '最近生成的方案（最多显示三项）',
          columns: ['序号', '方案'],
          rows: solutions.slice(-3).map((p, i) => [Math.max(1, solutions.length - 2) + i, p.join(' → ')]),
        },
      ],
    });
  const dfs = () => {
    add('enter', `进入深度 ${path.length}`, '只从尚未使用的位置选择下一个元素。');
    if (path.length === n) {
      solutions.push(path.map((i) => a[i]));
      add('solution', '生成一个完整排列', '记录以后继续回退，枚举其他分支。');
      return;
    }
    for (let i = 0; i < n; i++) {
      attempts++;
      add(
        'inspect',
        `检查位置 ${i}`,
        used[i] ? '当前路径已经使用，剪去这条分支。' : '当前位置还可使用，下一步选择它。',
        i
      );
      r.frames[r.frames.length - 1].prediction = {
        question: '这个位置还能加入当前排列吗？',
        choices: [
          { id: 'take', label: '选择并递归' },
          { id: 'skip', label: '跳过已使用位置' },
        ],
        answer: used[i] ? 'skip' : 'take',
      };
      if (used[i]) continue;
      used[i] = true;
      path.push(i);
      add('choose', `选择 ${a[i]}`, '设置 used，再进入下一层。', i);
      dfs();
      path.pop();
      used[i] = false;
      add('undo', `撤销 ${a[i]}`, '恢复 path 和 used，保证下一条分支不受污染。', i);
    }
  };
  dfs();
  add('end', `共生成 ${solutions.length} 个排列`, '整个搜索树已经走完，路径和 used 都恢复到初始状态。');
  return {
    frames: r.frames,
    output: String(solutions.length),
    summary: '全排列方案数量',
    result: { count: solutions.length, solutions, attempts },
  };
}

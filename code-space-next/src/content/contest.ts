import type { ContestId } from '../contest/types.ts';
import type { RawInput } from '../contest/input.ts';
import type { StudyMaterial } from './study.ts';
export interface InputField {
  key: string;
  label: string;
  type: 'number' | 'textarea' | 'text' | 'select';
  value: string;
  hint?: string;
  options?: { value: string; label: string }[];
}
export interface ContestTopic extends Omit<StudyMaterial, 'experiment' | 'codeCaption'> {
  group: string;
  level: '入门' | '进阶' | '提高';
  title: string;
  tags: string[];
  fields: InputField[];
  examples: { title: string; observe: string; fields: RawInput }[];
}
const number = (key: string, label: string, value: number, hint?: string): InputField => ({
  key,
  label,
  type: 'number',
  value: String(value),
  hint,
});
const area = (key: string, label: string, value: string, hint?: string): InputField => ({
  key,
  label,
  type: 'textarea',
  value,
  hint,
});
const text = (key: string, label: string, value: string, hint?: string): InputField => ({
  key,
  label,
  type: 'text',
  value,
  hint,
});
const source = (title: string, path: string) => ({ title, url: `https://oi-wiki.org/${path}/` });
const q = (question: string, choices: string[], answer: number, explanation: string) => ({
  question,
  choices,
  answer,
  explanation,
});
const graphEdges = '0 1\n0 2\n0 4\n1 3\n2 3\n3 4\n4 5';
function graphFields(mode: 'walk' | 'dijkstra' | 'topological' | 'kruskal'): InputField[] {
  return [
    number('n', '顶点数', 6, '1—12，顶点编号为 0 到 n−1'),
    ...(mode === 'walk'
      ? [
          {
            key: 'direction',
            label: '图的方向',
            type: 'select' as const,
            value: 'undirected',
            options: [
              { value: 'undirected', label: '无向图' },
              { value: 'directed', label: '有向图' },
            ],
          },
        ]
      : []),
    area(
      'edges',
      '边列表',
      mode === 'walk'
        ? graphEdges
        : mode === 'topological'
          ? '0 2\n1 2\n1 3\n2 4\n3 4\n4 5'
          : mode === 'dijkstra'
            ? '0 1 4\n0 2 1\n2 1 2\n1 3 1\n2 3 5\n3 4 3\n4 5 1'
            : '0 1 1\n0 2 4\n1 2 2\n1 3 5\n2 3 1\n3 4 3\n4 5 2\n2 5 8',
      ['dijkstra', 'kruskal'].includes(mode) ? '每行 u v 权值，最多 30 条边。' : '每行 u v，最多 30 条边。'
    ),
    ...(['walk', 'dijkstra'].includes(mode) ? [number('start', '起点', 0), number('target', '目标', 5)] : []),
  ];
}
const traversalMetrics = [
  { label: '遍历时间', value: 'O(V+E)' },
  { label: '辅助空间', value: 'O(V)' },
];
export const contestTopics: Record<ContestId, ContestTopic> = {
  dfs: {
    name: 'DFS 深度优先搜索',
    title: '沿一条路走深，再一步步回退。',
    group: '搜索与回溯',
    level: '入门',
    tags: ['图遍历', '递归', '连通性', '栈'],
    fields: graphFields('walk'),
    overview: '从起点递归访问尚未发现的邻接点。当前分支走完，再返回调用它的顶点，继续其他分支。',
    problem: '输出起点可达部分的 DFS 发现顺序；目标参数只用于展示遍历树中的首次路径。',
    prerequisite: '递归、邻接表、visited 标记',
    steps: ['进入时标记顶点', '递归探索未访问邻居', '完成后回退上一层'],
    invariant: '调用栈始终是一条当前探索路径；已标记顶点不会再次递归进入，因此图中的环不会造成无限递归。',
    metrics: traversalMetrics,
    analysis:
      '复杂度指邻接表准备好后的遍历。本演示按邻接点编号升序访问，便于复现；默认只覆盖起点可达部分。遍历整张非连通图需要从其他未访问顶点继续启动。',
    propertyLabel: '路径性质',
    property: 'DFS 首次路径不保证最短',
    pitfalls: [
      'visited 要在递归进入时设置；不能等所有邻居结束以后才设置。',
      '超长链会占用很深的递归栈，竞赛大图可使用显式栈；本页递归演示最多 12 点。',
    ],
    applications: ['连通块、可达性与环相关问题', '树上遍历、递归状态与后序处理', '回溯搜索的基础'],
    source: source('DFS（搜索）', 'search/dfs'),
    examples: [
      {
        title: '环与不可达顶点',
        observe: '0 与 1 形成环，2 与 3 在另一个分量；目标 3 不可达，不能声称遍历了整张图。',
        fields: { n: '4', edges: '0 1\n1 0\n2 3', direction: 'directed', start: '0', target: '3' },
      },
    ],
    quiz: [
      q(
        'visited 应在什么时刻设置？',
        ['进入顶点时', '所有邻居结束后', '仅最后一层设置'],
        0,
        '进入即标记，能阻止沿环重复递归。'
      ),
      q(
        'DFS 首次找到的路径一定最短吗？',
        ['一定', '不一定', '仅无向图一定'],
        1,
        'DFS 优先走深，不按距离的层数扩展。'
      ),
      q(
        '图不连通时，一次 DFS 会怎样？',
        ['自动发现所有点', '跳过所有边', '只覆盖起点可达部分'],
        2,
        '要得到整张图的遍历，需要外层循环对其他未访问顶点再启动。'
      ),
    ],
  },
  bfs: {
    name: 'BFS 广度优先搜索',
    title: '一层一层扩展，距离自然浮现。',
    group: '搜索与回溯',
    level: '入门',
    tags: ['图遍历', '无权最短路', '队列'],
    fields: graphFields('walk'),
    overview:
      '用先进先出的队列扩展顶点，先处理离起点近的层，再处理更远的层。无权图中首次发现时的距离就是最短边数。',
    problem: '计算起点到目标的最短边数，显示发现顺序、队列、父节点和还原路径；不可达输出 -1。',
    prerequisite: '队列、邻接表、距离数组',
    steps: ['起点标记并入队', '出队扩展邻接点', '首次发现时确定层数'],
    invariant: '队列中的层数不递减。每个顶点入队时就标记，最多入队一次；新发现点的距离是当前点距离加一。',
    metrics: traversalMetrics,
    analysis:
      '这里把每条边的代价视为 1，允许有向图或无向图。边权不同就不能用 BFS 层数替代带权距离；应先判断题目模型。',
    propertyLabel: '最短路适用条件',
    property: '无权图／所有边等权',
    pitfalls: [
      '不要到出队时才标记，否则同一个点可能多次入队。',
      'BFS 的遍历顺序可能不唯一，最短距离却不受同层邻居顺序影响。',
    ],
    applications: ['迷宫最少步数、无权最短路', '多源扩散与分层状态图', '与 DFS 对比搜索策略'],
    source: source('BFS（搜索）', 'search/bfs'),
    examples: [
      {
        title: '同图对比 DFS 与 BFS',
        observe: '目标 5 可以经 0→4→5 两步到达，而 DFS 的首次路径可能更长。',
        fields: { n: '6', edges: graphEdges, direction: 'undirected', start: '0', target: '5' },
      },
    ],
    quiz: [
      q('顶点应何时标记？', ['入队时', '最后出队时', '只标记目标'], 0, '首次发现就标记，避免重复入队。'),
      q(
        'BFS 能直接解决任意带权最短路吗？',
        ['能', '不能', '只要图连通就能'],
        1,
        '层数代表边数；不同边权会破坏这个对应关系。'
      ),
      q(
        '无权图首次发现 v 时距离是多少？',
        ['当前点距离', '队列长度', 'dist[u]+1'],
        2,
        '首次发现来自上一层，且更短的层已经优先处理。'
      ),
    ],
  },
  backtrack: {
    name: '回溯 · 全排列',
    title: '选择、递归、撤销，走过整个搜索树。',
    group: '搜索与回溯',
    level: '进阶',
    tags: ['枚举', '剪枝', '递归', '全排列'],
    fields: [text('values', '互不相同的元素', '1, 2, 3', '1—5 项；元素重复需要额外去重策略')],
    overview:
      '当前路径记录已经选出的前缀，used 记录哪些位置已经使用。枚举每一个合法选择，递归后恢复状态，再探索下一条分支。',
    problem: '生成所有不同位置的完整排列并统计数量，画布展示当前路径与最近三个方案。',
    prerequisite: 'DFS、递归参数、状态恢复',
    steps: ['判断候选是否可用', '选择并递归下一层', '撤销后继续其他选择'],
    invariant: 'path 中没有重复使用的位置；一次递归返回后，path 与 used 必须恢复到进入这条分支之前的状态。',
    metrics: [
      { label: '生成所有结果', value: 'O(n·n!)' },
      { label: '递归辅助空间', value: 'O(n)' },
      { label: '保存方案', value: 'O(n·n!)' },
    ],
    analysis:
      '方案数按阶乘增长，演示限制到 5 项，避免把大量快照变成等待。模板保留所有方案，页面只预览最近三个，方案总数按实际生成统计。',
    propertyLabel: '剪枝规则',
    property: '已用位置不能再次选择',
    pitfalls: [
      '撤销必须同时恢复 path 和 used，漏一步就会污染后续分支。',
      '重复数值的排列需要去重策略；本页要求输入元素互异。',
    ],
    applications: ['排列组合与状态空间枚举', '约束搜索、剪枝与回溯恢复', '递归正确性的练习'],
    source: source('回溯法', 'search/backtracking'),
    examples: [
      {
        title: '四个元素的搜索空间',
        observe: '应得到 24 个排列，结束后路径为空、used 全为 0。',
        fields: { values: '1, 2, 3, 4' },
      },
    ],
    quiz: [
      q(
        '递归返回后要做什么？',
        ['恢复路径和 used', '清空所有答案', '不需要操作'],
        0,
        '撤销当前分支的选择，下一分支才能从同一状态开始。'
      ),
      q('n 个互异元素有多少个全排列？', ['n²', 'n!', '2n'], 1, '各层选择数依次为 n、n−1、…、1。'),
      q(
        '某位置已在 path 中，接下来呢？',
        ['再次加入', '立刻结束所有搜索', '跳过这个候选'],
        2,
        '这一条候选不合法，其他候选仍可继续。'
      ),
    ],
  },
  dijkstra: {
    name: 'Dijkstra 最短路',
    title: '从当前最近的点，确定下一段距离。',
    group: '图论',
    level: '进阶',
    tags: ['优先队列', '松弛', '非负边权', '最短路'],
    fields: graphFields('dijkstra'),
    overview:
      '优先处理当前距离最小的顶点，尝试通过它改进邻接点的距离。用优先队列维护候选，过期记录弹出时跳过。',
    problem: '在非负边权有向图中求起点到目标的最短距离，并还原路径。',
    prerequisite: 'BFS、邻接表、优先队列、松弛',
    steps: ['弹出当前最小候选', '跳过过期记录', '松弛并加入新距离'],
    invariant: '非负边权保证被确定的最小距离不会再变小；每次松弛只接受严格更小的候选距离。',
    metrics: [
      { label: '含过期记录的堆版本', value: 'O((V+E) log(V+E))' },
      { label: '空间', value: 'O(V+E)' },
    ],
    analysis:
      '本页使用惰性删除的二叉堆，允许同一顶点同时有旧、新记录。模板与演示都在弹出时检查距离是否过期。',
    propertyLabel: '边权要求',
    property: '所有边权非负',
    pitfalls: [
      '存在负边时不能沿用确定最短距离的结论；输入会明确拒绝。',
      '不要把 ∞ 当作普通有限距离，也不能把过期队列记录再次当成有效状态。',
    ],
    applications: ['带权路网与代价最小路径', '优先队列的实际应用', '与无权 BFS 的模型区分'],
    source: source('最短路 · Dijkstra', 'graph/shortest-path'),
    examples: [
      {
        title: '更短路径与旧记录',
        observe: '顶点 1 先得到距离 4，后来经顶点 2 改成 3；旧的 4 会被丢弃。',
        fields: { n: '6', edges: '0 1 4\n0 2 1\n2 1 2\n1 3 1\n2 3 5\n3 4 3\n4 5 1', start: '0', target: '5' },
      },
    ],
    quiz: [
      q(
        '什么情况下可以使用这个模板？',
        ['所有边权非负', '允许任意负边', '只要边数少'],
        0,
        '非负性是“确定后不再变小”的关键前提。'
      ),
      q(
        '弹出的旧距离比当前 dist 大，应怎样做？',
        ['再次扩展', '跳过旧记录', '清空所有距离'],
        1,
        '惰性队列可能有重复记录，只扩展仍有效的最短记录。'
      ),
      q(
        '松弛是在比较什么？',
        ['两端编号', '两点入度', 'dist[u]+w 与 dist[v]'],
        2,
        '只有走过当前边得到更小代价，才更新。'
      ),
    ],
  },
  topological: {
    name: '拓扑排序 · Kahn',
    title: '先完成前置依赖，再释放后续任务。',
    group: '图论',
    level: '进阶',
    tags: ['DAG', '入度', '依赖关系', '队列'],
    fields: graphFields('topological'),
    overview: '维护剩余入度，把入度为 0 的顶点加入队列。每输出一个顶点，就删除它对后继的依赖边。',
    problem: '输出一个合法拓扑序；如果存在有向环，输出 CYCLE。',
    prerequisite: '有向图、入度、队列',
    steps: ['收集入度为 0 的点', '输出并移除出边', '检查是否覆盖全部点'],
    invariant: '可出队顶点已经没有未处理的前置依赖；每条边只在其起点被处理时减少一次入度。',
    metrics: [
      { label: '时间', value: 'O(V+E)' },
      { label: '辅助空间', value: 'O(V)' },
    ],
    analysis: '同一 DAG 可能有多个拓扑序。本页初始零入度顶点按编号入队，同层处理遵循 FIFO，便于复现。',
    propertyLabel: '环检测',
    property: '输出数 < V 时存在有向环',
    pitfalls: [
      '环上的顶点可能始终无法入队，不能把已有的部分序列当成完整答案。',
      '对无向图直接套用入度规则没有这里的依赖语义。',
    ],
    applications: ['课程前置、编译和任务依赖', 'DAG 上的动态规划顺序', '有向环检测'],
    source: source('拓扑排序', 'graph/topo'),
    examples: [
      {
        title: '形成一个有向环',
        observe: '三个顶点互相依赖，队列为空而输出不足 V，应明确报告 CYCLE。',
        fields: { n: '3', edges: '0 1\n1 2\n2 0' },
      },
    ],
    quiz: [
      q(
        '什么顶点可以先处理？',
        ['剩余入度为 0', '出度最大', '编号最小的任意点'],
        0,
        '它已经不再依赖尚未处理的点。'
      ),
      q('合法拓扑序一定唯一吗？', ['一定', '不一定', '一定有两个'], 1, '多个顶点可以同时满足零入度条件。'),
      q(
        '队列为空但只输出一部分点，意味着什么？',
        ['一定无边', '已经完成', '存在有向环'],
        2,
        '剩余点无法解除全部前置依赖。'
      ),
    ],
  },
  kruskal: {
    name: 'Kruskal 最小生成树',
    title: '挑选便宜的连接，同时拒绝环。',
    group: '图论',
    level: '进阶',
    tags: ['最小生成树', '贪心', '并查集', '连通性'],
    fields: graphFields('kruskal'),
    overview: '先按边权排序，依次选择连接不同连通块的边。使用并查集判断加入当前边是否会产生环。',
    problem: '求无向图最小生成树的权值；图不连通时输出 DISCONNECTED，并显示当前生成森林。',
    prerequisite: '无向图、贪心、并查集',
    steps: ['按边权排序', '判断两端是否同组', '接受连接或拒绝成环边'],
    invariant: '已选边始终形成森林。每次接受跨连通块的最小候选边，保持能够扩展成最小生成树的性质。',
    metrics: [
      { label: '主要时间', value: 'O(E log E)' },
      { label: '空间', value: 'O(V+E)' },
    ],
    analysis:
      '最小生成树优化的是连接全部顶点的总边权，不是从某个起点出发的最短路径。允许负边；图不连通时得到森林而不是一棵树。',
    propertyLabel: '生成树完成条件',
    property: '连通且接受 V−1 条边',
    pitfalls: [
      '已连通两端之间的边会成环，不能因为权值小就接受。',
      '图不连通时不可把森林权值冒充生成树答案。',
    ],
    applications: ['最低连接成本', '网络铺设与连通块合并', '贪心与并查集协作'],
    source: source('最小生成树 · Kruskal', 'graph/mst'),
    examples: [
      {
        title: '两个互不相连的分量',
        observe: '两条边得到森林权值 3，但不能连接四个顶点，模板输出 DISCONNECTED。',
        fields: { n: '4', edges: '0 1 1\n2 3 2' },
      },
    ],
    quiz: [
      q(
        '接受一条边前应检查什么？',
        ['两端是否属于不同集合', '起点是否为 0', '权值是否是正数'],
        0,
        '不同集合之间连边不会产生环。'
      ),
      q('MST 与单源最短路相同吗？', ['相同', '不同', '只在负边时不同'], 1, '两者的目标函数不同。'),
      q('有 V 个顶点的生成树有多少条边？', ['V', 'V+1', 'V−1'], 2, '连通且无环的树恰有 V−1 条边。'),
    ],
  },
  knapsack: {
    name: '0/1 背包',
    title: '选与不选，来自上一行的两个答案。',
    group: '动态规划',
    level: '进阶',
    tags: ['状态转移', '容量', '最优子结构'],
    fields: [
      number('capacity', '背包容量', 7, '1—16'),
      area('items', '物品：重量 价值', '2 3\n3 4\n4 5\n5 8', '最多 8 件，重量为正整数，每件至多一次'),
    ],
    overview:
      'dp[i][c] 表示前 i 件物品、容量不超过 c 时的最大价值。选择当前物品时，使用上一行减少重量后的状态。',
    problem: '求最大价值并回溯一组选中物品，观察每一格转移依赖哪些先前状态。',
    prerequisite: '二维数组、最优子结构、状态含义',
    steps: ['初始化无物品状态', '比较不选与选', '回溯选中的物品'],
    invariant: '第 i 行只依赖第 i−1 行，因此每件物品最多使用一次；求出的值允许容量没有完全装满。',
    metrics: [
      { label: '时间', value: 'O(nW)' },
      { label: '本页二维空间', value: 'O(nW)' },
    ],
    analysis:
      '演示使用二维表便于看依赖。竞赛中可把空间压到 O(W)，但一维更新要倒序遍历容量，避免重复选择同一物品。',
    propertyLabel: '物品约束',
    property: '每件物品至多使用一次',
    pitfalls: [
      '一维压缩后从小到大更新，会变成允许重复使用的完全背包语义。',
      '容量不足时不能访问负下标；本页的状态定义为“不超过容量”，不是必须恰好装满。',
    ],
    applications: ['容量／预算约束选择', '二维 DP 与滚动数组', '方案回溯'],
    source: source('背包 DP', 'dp/knapsack'),
    examples: [
      {
        title: '一件物品不能重复使用',
        observe: '容量 4、唯一物品重量 2 价值 3，正确答案是 3，不是 6。',
        fields: { capacity: '4', items: '2 3' },
      },
    ],
    quiz: [
      q(
        '选择当前物品时依赖哪一行？',
        ['上一行', '当前行同一格', '下一行'],
        0,
        '使用上一行可以排除重复使用当前物品。'
      ),
      q(
        '一维 0/1 背包容量应该怎样遍历？',
        ['升序', '降序', '任意'],
        1,
        '降序让来源仍是处理本件物品之前的状态。'
      ),
      q(
        '本页 dp[i][c] 的容量语义是什么？',
        ['必须恰好用完', '只允许空背包', '使用重量不超过 c'],
        2,
        '初始化和转移都按“不超过容量”的定义。'
      ),
    ],
  },
  lis: {
    name: '最长上升子序列 LIS',
    title: '把当前位置，接到更好的前驱之后。',
    group: '动态规划',
    level: '进阶',
    tags: ['线性 DP', '子序列', '前驱还原'],
    fields: [text('values', '原序列', '3, 1, 2, 5, 4, 6', '1—14 项，允许重复值')],
    overview: '用 dp[i] 表示以第 i 项结尾的最长严格上升子序列长度，枚举更早且更小的元素作为前驱。',
    problem: '输出最长严格上升子序列长度，并通过前驱指针还原一条实际方案。',
    prerequisite: '数组、前驱状态、子序列与子数组的区别',
    steps: ['每个位置至少为 1', '枚举合法的更早前驱', '更新长度并还原方案'],
    invariant: '计算 i 时，所有 j<i 的状态已经确定；只有 a[j]<a[i] 才能延长严格上升子序列。',
    metrics: [
      { label: '本页时间', value: 'O(n²)' },
      { label: '辅助空间', value: 'O(n)' },
    ],
    analysis:
      '这里先学习二重循环状态转移，没有使用 O(n log n) 二分优化。OI Wiki 基础中的相关例题包含不下降版本，本页明确使用严格小于。',
    propertyLabel: '顺序约束',
    property: '可以不连续，但必须保留原序列顺序',
    pitfalls: [
      '子序列不要求连续，不能和最长连续上升子数组混淆。',
      '严格上升用 <；改成 <= 就变成不下降子序列。',
    ],
    applications: ['线性 DP 的状态设计', '前驱与方案还原', '后续二分优化的基础'],
    source: source('动态规划基础（严格上升变体）', 'dp/basic'),
    examples: [
      {
        title: '相等值不能延长',
        observe: '[2,2,2] 的严格 LIS 长度为 1，不是 3。',
        fields: { values: '2, 2, 2' },
      },
    ],
    quiz: [
      q(
        'dp[i] 表示什么？',
        ['以 i 结尾的最优长度', '整个前缀的数值之和', '连续段的长度'],
        0,
        '状态必须明确结尾，才能判断是否可接上当前元素。'
      ),
      q(
        '严格上升时，前驱需要满足什么？',
        ['a[j] <= a[i]', 'a[j] < a[i]', 'a[j] > a[i]'],
        1,
        '相等不能增长严格上升长度。'
      ),
      q('子序列是否必须连续？', ['必须', '只能跳过一个位置', '不必须'], 2, '只需保持相对先后顺序。'),
    ],
  },
  'union-find': {
    name: '并查集 DSU',
    title: '沿父指针找到代表，再把集合合起来。',
    group: '数据结构',
    level: '进阶',
    tags: ['路径压缩', '按大小合并', '连通性'],
    fields: [
      number('n', '元素数', 6, '1—10，编号从 0 开始'),
      area(
        'operations',
        '操作序列',
        'union 0 1\nunion 2 3\nsame 0 3\nunion 1 2\nfind 3\nsame 0 3',
        'union a b / find a / same a b，最多 10 条'
      ),
    ],
    overview:
      '用根节点代表一个集合。find 沿父指针找到根，union 把两个集合的根连接起来；路径压缩和按大小合并共同改善后续访问。',
    problem: '依次执行合并、查根与同组判断，画出真实父指针森林。',
    prerequisite: '树的父节点、集合与连通分量',
    steps: ['查找两个代表元', '把较小集合接到较大集合', '压缩路径与回答查询'],
    invariant: '每个元素最终沿父指针到达唯一根；合并只连接不同根，不能把父指针结构连成环。',
    metrics: [
      { label: '单次操作均摊', value: 'O(α(n))' },
      { label: '存储', value: 'O(n)' },
    ],
    analysis:
      'α 为反阿克曼函数；这个界依赖路径压缩与按大小合并同时使用。size 只在根节点上代表集合大小，根的编号不等于集合最小元素。',
    propertyLabel: '支持的关系',
    property: '合并与连通查询，不直接支持删除',
    pitfalls: [
      '同组元素重复 union 不能再次增加集合大小。',
      '查根过程中要保留根的语义，不能让非根与任意节点互连成环。',
    ],
    applications: ['动态连通性', 'Kruskal 的判环', '等价关系合并'],
    source: source('并查集', 'ds/dsu'),
    examples: [
      {
        title: '合并以后再查深层元素',
        observe: '先组成两个小集合，再合并，find 3 会把父指针直接压到新根。',
        fields: { n: '4', operations: 'union 0 1\nunion 2 3\nunion 0 2\nfind 3\nsame 1 3' },
      },
    ],
    quiz: [
      q(
        '代表元必须是集合最小编号吗？',
        ['不必须', '必须', '必须最大'],
        0,
        '代表元由合并策略决定，集合关系不依赖具体编号。'
      ),
      q('路径压缩会改变集合成员关系吗？', ['会', '不会', '只改变一半'], 1, '它只缩短到根的路径。'),
      q(
        '重复合并同一集合，应怎样处理？',
        ['再加一次大小', '清空父节点', '保持不变'],
        2,
        '两端根相同就不需要继续合并。'
      ),
    ],
  },
  fenwick: {
    name: '树状数组 Fenwick',
    title: '用 lowbit，把前缀拆成互不重叠的小段。',
    group: '数据结构',
    level: '进阶',
    tags: ['lowbit', '前缀和', '单点增加', '区间查询'],
    fields: [
      text('values', '初始数组', '2, 1, 3, 4, 5, 2', '1—12 项；本页位置从 1 开始'),
      area('operations', '操作序列', 'sum 4\nadd 2 3\nrange 2 5\nsum 0', 'add i delta / sum r / range l r'),
    ],
    overview:
      'tree[i] 保存以位置 i 结尾、长度为 lowbit(i) 的段和。查询前缀时向左拆段，单点增加时向上更新覆盖它的节点。',
    problem: '支持单点增加、前 r 项和、闭区间 [l,r] 和；显示每次实际经过的 lowbit 索引。',
    prerequisite: '前缀和、二进制最低位、索引约定',
    steps: ['理解每个节点的覆盖段', '查询时 i 减 lowbit', '修改时 i 加 lowbit'],
    invariant: 'tree[i] 始终代表 [i−lowbit(i)+1,i] 的和；一次修改完成后，所有包含该位置的节点都已更新。',
    metrics: [
      { label: '单次修改／查询', value: 'O(log n)' },
      { label: '本页初始化', value: 'O(n log n)' },
      { label: '存储', value: 'O(n)' },
    ],
    analysis:
      '本页采用 1-based 树索引。sum(0)=0，区间和为 sum(r)−sum(l−1)。模型逐步展示修改传播，中间状态尚未完成时不会插入另一条查询。',
    propertyLabel: '支持操作',
    property: '单点增加与区间和',
    pitfalls: [
      'add 的位置不能为 0，否则 i += lowbit(i) 无法前进。',
      '普通求和树状数组不能把“前缀和相减”直接套用于最大值等没有对应逆操作的统计。',
    ],
    applications: ['动态前缀和与区间和', '逆序对计数的基础', '离线统计与离散化后的频率维护'],
    source: source('树状数组', 'ds/fenwick'),
    examples: [
      {
        title: '先修改，再查询',
        observe: 'sum 4 先为 10；位置 2 增加 3 后，sum 4 应变成 13。sum 0 应为 0。',
        fields: { values: '2, 1, 3, 4', operations: 'sum 4\nadd 2 3\nsum 4\nsum 0' },
      },
    ],
    quiz: [
      q('lowbit(6) 是多少？', ['2', '4', '6'], 0, '6 的二进制为 110，最低的 1 表示 2。'),
      q(
        '单点增加时索引怎样变化？',
        ['i -= lowbit(i)', 'i += lowbit(i)', 'i 固定不变'],
        1,
        '沿覆盖当前位置的更大段向上更新。'
      ),
      q(
        '闭区间 [l,r] 和怎样计算？',
        ['sum(r)−sum(l)', 'sum(r)+sum(l)', 'sum(r)−sum(l−1)'],
        2,
        '前 l−1 项正好是需要排除的部分。'
      ),
    ],
  },
  'segment-tree': {
    name: '线段树 · 区间和',
    title: '把区间分成树，让修改与查询沿路径发生。',
    group: '数据结构',
    level: '提高',
    tags: ['区间查询', '单点赋值', '二叉树'],
    fields: [
      text('values', '初始数组', '2, 1, 3, 4, 5, 2', '1—12 项，数组下标从 0 开始'),
      area('operations', '操作序列', 'sum 1 4\nset 2 8\nsum 0 3', 'set i value / sum l r，查询为闭区间'),
    ],
    overview:
      '每个节点代表一段区间并保存区间和，左右子节点覆盖它的两个不重叠部分。修改沿根到叶子传播，查询按覆盖关系拆分。',
    problem: '构建区间和线段树，支持单点赋值与闭区间求和，观察完整覆盖、部分覆盖和不相交。',
    prerequisite: '递归、区间划分、合并函数',
    steps: ['建立区间与叶子', '沿修改位置下降并回写', '分解查询并合并贡献'],
    invariant: '已完成更新的每个内部节点，其区间和等于两个子节点的和；查询完整采用的区间彼此不重叠。',
    metrics: [
      { label: '构建', value: 'O(n)' },
      { label: '修改／查询', value: 'O(log n)' },
      { label: '空间', value: 'O(n)' },
    ],
    analysis:
      '本页采用 0-based 数组下标和闭区间。只实现单点赋值与区间和；区间批量修改需要额外的懒标记设计，不能直接当作本模板已有能力。',
    propertyLabel: '合并操作',
    property: '区间和 = 左和 + 右和',
    pitfalls: [
      '查询遇到完整覆盖就返回，继续下降后再次相加会重复统计。',
      '修改叶子以后必须重新合并所有祖先，不能只改原数组。',
    ],
    applications: ['动态区间统计', '线段树信息合并与递归边界', '后续懒标记、区间最值的基础'],
    source: source('线段树基础', 'ds/seg'),
    examples: [
      {
        title: '覆盖与单点修改',
        observe: '初始 sum 1 3 为 8；将位置 2 从 3 改成 8 后，应为 13。',
        fields: { values: '2, 1, 3, 4', operations: 'sum 1 3\nset 2 8\nsum 1 3' },
      },
    ],
    quiz: [
      q(
        '完整被查询包含的节点应怎样处理？',
        ['直接采用节点和', '总是继续下降', '忽略该节点'],
        0,
        '完整覆盖可以直接返回，不必再次拆开。'
      ),
      q(
        '修改叶子后还要做什么？',
        ['无需处理', '逐层回写祖先', '删除整棵树'],
        1,
        '祖先保存的区间和必须与新叶子保持一致。'
      ),
      q(
        '本页 set i value 表示什么？',
        ['区间都加 value', '只改查询结果', '把第 i 项赋为 value'],
        2,
        '这是单点赋值，不是区间增加。'
      ),
    ],
  },
  kmp: {
    name: 'KMP 字符串匹配',
    title: '失配以后，文本不回头。',
    group: '字符串',
    level: '提高',
    tags: ['前缀函数', '模式匹配', '线性算法'],
    fields: [
      text('text', '文本串', 'ABABABA', '1—48 个可见英文字符，区分大小写'),
      text('pattern', '模式串', 'ABA', '1—12 个可见英文字符，不能为空'),
    ],
    overview: '先计算模式串的前缀函数，失配时利用已匹配部分的重复前后缀调整模式位置，不回退文本指针。',
    problem: '找出全部匹配起点，包括互相重叠的匹配；下标从 0 开始。',
    prerequisite: '字符串下标、真前缀与真后缀',
    steps: ['建立前缀函数 pi', '文本扫描并按 pi 回退', '命中后继续寻找重叠匹配'],
    invariant:
      '匹配长度 j 表示文本当前位置之前已经匹配的模式前缀；失配后 pi[j−1] 给出仍可能保留的最长前后缀长度。',
    metrics: [
      { label: '时间', value: 'O(n+m)' },
      { label: '辅助空间', value: 'O(m)' },
    ],
    analysis:
      '本页输入使用可见英文字符，保证模板字节下标与画布字符下标一致。pi 保存长度，不是文本中的匹配位置。',
    propertyLabel: '指针移动',
    property: '文本 i 不回退，模式长度 j 可回退',
    pitfalls: [
      '失配回退用 pi[j−1]，不是把 j 减一就结束。',
      '命中一次后仍使用前缀函数恢复 j，才能继续发现重叠匹配。',
    ],
    applications: ['单模式字符串匹配', '重复前后缀与字符串周期', '后续自动机与多模式算法的基础'],
    source: source('前缀函数与 KMP', 'string/kmp'),
    examples: [
      {
        title: '重叠的三次匹配',
        observe: 'ABABABA 中 ABA 的起点为 0、2、4，不能漏掉重叠部分。',
        fields: { text: 'ABABABA', pattern: 'ABA' },
      },
    ],
    quiz: [
      q(
        '失配后文本 i 是否回退？',
        ['不回退', '回到 0', '每次退一格'],
        0,
        '只调整模式匹配长度，文本继续向前。'
      ),
      q(
        'pi[i] 保存的是什么？',
        ['文本起点', '最长相同真前后缀长度', '剩余字符数'],
        1,
        '它描述模式串自身的重复结构。'
      ),
      q(
        'ABABA 中 ABA 的全部起点是什么？',
        ['只有 0', '只有 2', '0 和 2'],
        2,
        '命中后仍能保留一个 A，继续找到重叠匹配。'
      ),
    ],
  },
  trie: {
    name: 'Trie 字典树',
    title: '让相同前缀，共享同一条路径。',
    group: '字符串',
    level: '进阶',
    tags: ['前缀树', '单词集合', '字典查询'],
    fields: [
      area('words', '单词列表', 'apple\napply\napt\nbat', '1—8 个小写单词，每词最多 8 字母，总长度最多 40'),
      text('query', '查询串', 'app', '小写英文，区分完整单词与前缀'),
    ],
    overview: '沿字符创建或复用分支，让多个单词共享前缀。路径存在只证明前缀存在，单词结尾还需要独立标记。',
    problem: '插入单词后查询：完整单词输出 WORD，仅前缀输出 PREFIX，不存在路径输出 NONE。',
    prerequisite: '树、字符映射、单词结尾标记',
    steps: ['逐字符创建或复用分支', '在末尾累加结束标记', '查询路径并检查末尾状态'],
    invariant: '从根到节点的字符序列唯一确定一个前缀；end 计数只表示恰好在该节点结束的单词数量。',
    metrics: [
      { label: '插入／查询一词', value: 'O(L)' },
      { label: '空间', value: 'O(总字符数)' },
    ],
    analysis:
      '本页使用 a—z 的字符映射，不以 26 个空槽占满画布。重复插入只增加结尾计数；已共享的路径不会重复创建。',
    propertyLabel: '查询区分',
    property: '完整单词 ≠ 仅有前缀',
    pitfalls: [
      '查到路径末尾不代表这个前缀被作为完整单词插入。',
      '插入一个长词不能自动把所有前缀都标记为完整单词。',
    ],
    applications: ['字典查询与前缀检索', '字符串集合的共享结构', '后续 AC 自动机的基础'],
    source: source('字典树 Trie', 'string/trie'),
    examples: [
      {
        title: '前缀存在但单词不存在',
        observe: '插入 apple、apply 后，app 返回 PREFIX；改查询为 apple 应返回 WORD。',
        fields: { words: 'apple\napply', query: 'app' },
      },
    ],
    quiz: [
      q(
        '判断完整单词存在还要看什么？',
        ['末尾 end 标记', '路径长度是否为偶数', '根的编号'],
        0,
        '只有路径而没有结束标记时，只能说明前缀存在。'
      ),
      q(
        '重复插入 apple 会怎样？',
        ['新建完整第二棵树', '复用路径并增加结尾计数', '删除旧路径'],
        1,
        '本实现用 end 计数记录重复插入。'
      ),
      q(
        '只有 apple 时查询 app 输出什么？',
        ['WORD', 'NONE', 'PREFIX'],
        2,
        '路径存在，但 app 没有单独结束标记。'
      ),
    ],
  },
  gcd: {
    name: '欧几里得算法 GCD',
    title: '把两个数的问题，交给更小的余数。',
    group: '数论',
    level: '入门',
    tags: ['最大公约数', '辗转相除', '取模'],
    fields: [number('a', '整数 a', 48, '0—10⁹'), number('b', '整数 b', 18, '0—10⁹')],
    overview:
      '利用 gcd(a,b)=gcd(b,a mod b)，反复把第二个数变为余数。余数最终为 0 时，另一个数就是最大公约数。',
    problem: '输出两个非负整数的最大公约数，逐轮展示商、余数和状态替换。',
    prerequisite: '整数除法、余数、公约数',
    steps: ['计算商与余数', '用 b 和余数替换状态', '第二项为 0 时返回'],
    invariant: '每次替换都保留相同的公约数集合；非零余数严格小于除数，过程会结束。',
    metrics: [
      { label: '时间', value: 'O(log min(a,b))' },
      { label: '迭代空间', value: 'O(1)' },
    ],
    analysis:
      '先判断 b 是否为 0，再计算 a mod b。本页约定 gcd(0,0)=0，零边界单独说明；复杂度通常针对两数都为正的情形。',
    propertyLabel: '终止条件',
    property: 'b = 0',
    pitfalls: ['不能在判断 b=0 之前做取模。', '最大公约数不是最小公倍数，二者应用和计算方式不同。'],
    applications: ['约分、互质判断', '最小公倍数与数论预处理', '扩展欧几里得的基础'],
    source: source('最大公约数', 'math/number-theory/gcd'),
    examples: [
      { title: '一项为零的边界', observe: 'gcd(0,18)=18，不需要先执行除法。', fields: { a: '0', b: '18' } },
    ],
    quiz: [
      q(
        'gcd(a,b) 可以替换成什么？',
        ['gcd(b,a mod b)', 'gcd(a+b,b)', 'a mod b 本身'],
        0,
        '带余除法保持公约数集合。'
      ),
      q('什么时候结束？', ['a 等于 1', 'b 等于 0', '商等于 0'], 1, '此时 gcd(a,0)=a。'),
      q('gcd(0,18) 是多少？', ['0', '1', '18'], 2, '18 的全部约数都整除 0，最大的是 18。'),
    ],
  },
  'fast-power': {
    name: '快速幂 · 模幂',
    title: '指数减半，乘法不再做十亿次。',
    group: '数论',
    level: '进阶',
    tags: ['二进制', '模运算', '精确整数'],
    fields: [
      number('a', '底数', 3, '0—10⁹'),
      number('b', '指数', 13, '0—10⁹'),
      number('mod', '模数', 1000, '1—10⁹'),
    ],
    overview: '把指数写成二进制，逐位决定是否乘入当前底数；每处理一位，就把底数平方并将指数减半。',
    problem: '精确计算 a 的 b 次方模 m，展示当前二进制位、底数和累计答案。',
    prerequisite: '乘法单位元、二进制、取模',
    steps: ['检查当前最低位', '为 1 时乘入结果', '底数平方、指数减半'],
    invariant:
      '处理过的位已经体现在答案中；剩余指数与当前底数继续表示尚未乘入的部分。每次运算后取模保持结果同余。',
    metrics: [
      { label: '乘法轮数', value: 'O(log b)' },
      { label: '辅助空间', value: 'O(1)' },
    ],
    analysis:
      '模型用 BigInt 计算，避免 JavaScript 浮点整数乘法失真。C++ 模板的模数限制在 10⁹，两个模内数乘积可放入 64 位整数。指数为 0 按单位元 1 取模。',
    propertyLabel: '数值约定',
    property: '非负整数指数；模数至少为 1',
    pitfalls: [
      '不能用普通浮点幂后再取模替代精确模幂。',
      '每次乘入和平方都要取模；更大模数需要另行处理乘法溢出。',
    ],
    applications: ['大指数模运算', '费马小定理相关计算的基础', '矩阵快速幂与二进制倍增的入口'],
    source: source('快速幂', 'math/binary-exponentiation'),
    examples: [
      {
        title: '指数为零',
        observe: '3⁰ mod 1000 = 1；将模数改成 1，结果应为 0。',
        fields: { a: '3', b: '0', mod: '1000' },
      },
    ],
    quiz: [
      q(
        '最低位为 0 时是否乘入答案？',
        ['不乘入', '必须乘入', '清零答案'],
        0,
        '这一位不包含当前底数的幂贡献。'
      ),
      q('每轮剩余指数怎样变化？', ['增加 1', '整除 2', '乘以 2'], 1, '每轮处理一个二进制位。'),
      q('b=0、m=1 时结果是多少？', ['1', 'a', '0'], 2, '单位元 1 也要对模数 1 取模。'),
    ],
  },
  sieve: {
    name: '埃氏筛 · 素数筛',
    title: '从平方开始，划去确定的合数。',
    group: '数论',
    level: '进阶',
    tags: ['素数', '预处理', '埃拉托斯特尼筛'],
    fields: [number('limit', '筛选上限', 60, '2—120，画布按实际数字展示')],
    overview:
      '从小到大找到尚未被筛掉的候选素数，把它的倍数标记为合数；从 p² 开始可以略去已经被更小因子处理的倍数。',
    problem: '输出 2 到 n 的所有素数，观察哪些数被哪个筛因子标记。',
    prerequisite: '整除、素数与合数、数组标记',
    steps: ['跳过已标记的候选', '从 p² 筛去倍数', '收集剩余素数'],
    invariant: '被标记的数一定有已知因子；完成所有 p≤√n 的筛选后，剩余大于 1 的候选都是素数。',
    metrics: [
      { label: '时间', value: 'O(n log log n)' },
      { label: '存储', value: 'O(n)' },
    ],
    analysis:
      '这是埃氏筛，不是线性筛。0 和 1 单独排除；演示结束之前，未标记数先称为候选，不提前把所有候选当成已证素数。',
    propertyLabel: '起始倍数',
    property: '从 p² 开始',
    pitfalls: ['不要把 1 当作素数。', '循环边界需要包含平方恰等于 n 的情况，避免漏筛平方数。'],
    applications: ['批量素数预处理', '因数分解的基础', '后续最小质因子和线性筛'],
    source: source('筛法', 'math/number-theory/sieve'),
    examples: [
      {
        title: '检查平方数边界',
        observe: '上限 49 时，7² 恰好在边界，49 必须被筛掉。',
        fields: { limit: '49' },
      },
    ],
    quiz: [
      q('1 是素数吗？', ['不是', '是', '取决于 n'], 0, '素数必须大于 1。'),
      q('筛因子 p 从哪个倍数开始？', ['2p−1', 'p²', 'p−1'], 1, '更小倍数已有较小因子处理。'),
      q('n=49 时还要处理 p=7 吗？', ['不需要', '只在 n>49 时', '需要'], 2, '条件包含 p²<=n，才能筛掉 49。'),
    ],
  },
  'prefix-sum': {
    name: '前缀和 · 区间查询',
    title: '一次预处理，让区间和只剩一次相减。',
    group: '基础方法',
    level: '入门',
    tags: ['静态区间和', '预处理', '下标边界'],
    fields: [
      text('values', '原数组', '2, -1, 3, 4, 5', '1—14 项，允许负数'),
      area('queries', '闭区间查询', '0 2\n1 4', '每行 l r，0-based 且包含左右端点'),
    ],
    overview: '用 p[k] 记录前 k 项之和。原数组闭区间 [l,r] 的和就是 p[r+1]−p[l]，无需重复遍历区间。',
    problem: '建立前缀和，并依次回答多组静态闭区间求和。',
    prerequisite: '数组、累加、下标与项数',
    steps: ['设置 p[0]=0', '依次累加建立前缀', '用两个前缀相减'],
    invariant: 'p[k] 不包含下标 k 本身，而是恰好包含前 k 项；因此右端点 r 需要转换为项数 r+1。',
    metrics: [
      { label: '预处理', value: 'O(n)' },
      { label: '单次查询', value: 'O(1)' },
      { label: '空间', value: 'O(n)' },
    ],
    analysis:
      '本页的原数组不在查询之间修改；动态修改若直接重建全部前缀会变慢，可以进一步学习树状数组或线段树。',
    propertyLabel: '数据条件',
    property: '静态数组；闭区间下标从 0 开始',
    pitfalls: ['写成 p[r]−p[l] 会漏掉右端点。', '查询从 0 开始时依靠 p[0]=0，不访问负下标。'],
    applications: ['静态区间统计', '子数组与差分思想的基础', '二维前缀和的入口'],
    source: source('前缀和与差分', 'basic/prefix-sum'),
    examples: [
      {
        title: '单元素与全区间',
        observe: '[0,0] 返回第一项，[0,n−1] 返回全部项之和。',
        fields: { values: '2, -1, 3', queries: '0 0\n0 2' },
      },
    ],
    quiz: [
      q('p[0] 应是多少？', ['0', 'a[0]', '1'], 0, '空前缀的和为 0。'),
      q(
        '闭区间 [l,r] 的公式是什么？',
        ['p[r]−p[l]', 'p[r+1]−p[l]', 'p[r]+p[l]'],
        1,
        '前 r+1 项减去前 l 项。'
      ),
      q(
        '修改一项以后旧前缀还能直接用吗？',
        ['能', '只有首项能', '不能，相关前缀已改变'],
        2,
        '静态前缀不是动态数据结构。'
      ),
    ],
  },
  'interval-greedy': {
    name: '区间贪心 · 活动选择',
    title: '优先结束更早的活动，给后面留下空间。',
    group: '基础方法',
    level: '进阶',
    tags: ['贪心', '排序', '区间调度'],
    fields: [
      area('intervals', '活动：开始 结束', '0 10\n1 3\n3 5\n5 7\n2 6', '1—8 项；时间为 0—30，允许首尾相接'),
    ],
    overview: '为选择最多互不重叠的活动，先按结束时间排序，再依次接受与上次选择不冲突的活动。',
    problem: '最大化活动数量；画布使用 [开始,结束) 半开区间，因此首尾相接可以同时选择。',
    prerequisite: '排序、区间重叠、交换论证',
    steps: ['按结束时间排序', '检查是否与已选冲突', '接受后更新结束时间'],
    invariant: '当前方案始终不冲突；选结束更早的可行活动，不会比选结束更晚的活动更挤占后续空间。',
    metrics: [
      { label: '排序与扫描', value: 'O(n log n)' },
      { label: '排序后扫描', value: 'O(n)' },
      { label: '示例存储', value: 'O(n)' },
    ],
    analysis: '这里目标是数量最大。活动有不同收益时不能直接使用这个贪心求最大收益，需要重新建模。',
    propertyLabel: '边界约定',
    property: '开始时间 >= 上次结束时间即可接续',
    pitfalls: [
      '按开始时间或活动长度排序不能替代结束时间策略。',
      '不能把无权数量目标直接换成带权收益目标而保留原算法。',
    ],
    applications: ['活动选择与资源调度', '贪心选择和交换论证', '带权区间 DP 的前置对比'],
    source: source('贪心', 'basic/greedy'),
    examples: [
      {
        title: '开始更早不一定更好',
        observe: '选择 [0,10) 只能做一项；选择 [1,3)、[3,5)、[5,7) 可以做三项。',
        fields: { intervals: '0 10\n1 3\n3 5\n5 7' },
      },
    ],
    quiz: [
      q('这里首先按什么排序？', ['结束时间', '开始时间', '活动编号'], 0, '尽早结束为后续保留更多可行空间。'),
      q(
        '上项在 3 结束，下项在 3 开始，可以都选吗？',
        ['不可以', '可以', '只有编号相同可以'],
        1,
        '本页使用半开区间，首尾相接不冲突。'
      ),
      q(
        '活动收益不同还能直接保证收益最大吗？',
        ['能', '按编号后能', '不能'],
        2,
        '问题目标已经改变，通常需要其他模型。'
      ),
    ],
  },
};
export const defaultContestRaw = (id: ContestId): RawInput =>
  Object.fromEntries(contestTopics[id].fields.map((f) => [f.key, f.value]));

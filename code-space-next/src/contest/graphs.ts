import type { ContestResult, GraphInput, Recorder, ScenePanel } from './types.ts';
import { DisjointSet, MinHeap, pathTo } from './core.ts';
export type GraphAlgorithm = 'dfs' | 'bfs' | 'dijkstra' | 'topological' | 'kruskal';
export function solveGraph(id: GraphAlgorithm, input: GraphInput, r: Recorder): ContestResult {
  const { n, edges, start, target, directed } = input;
  const adj = Array.from({ length: n }, () => [] as { to: number; weight: number; id: string }[]);
  for (const e of edges) {
    adj[e.from].push({ to: e.to, weight: e.weight, id: e.id });
    if (!directed) adj[e.to].push({ to: e.from, weight: e.weight, id: e.id });
  }
  adj.forEach((a) => a.sort((x, y) => x.to - y.to || x.weight - y.weight || x.id.localeCompare(y.id)));
  const seen = Array(n).fill(false) as boolean[],
    done = new Set<number>(),
    parent = Array(n).fill(-1) as number[],
    parentEdge = Array(n).fill('') as string[],
    order: number[] = [];
  let checks = 0;
  const graph = (
    current = -1,
    activeEdge = '',
    chosen: string[] = parentEdge.filter(Boolean),
    path: number[] = []
  ): ScenePanel => ({
    kind: 'graph',
    title: directed ? '有向图' : '无向图',
    nodes: Array.from({ length: n }, (_, i) => ({
      id: `n${i}`,
      label: String(i),
      state:
        i === current
          ? 'current'
          : path.includes(i)
            ? 'chosen'
            : done.has(i)
              ? 'done'
              : seen[i]
                ? 'seen'
                : 'muted',
    })),
    edges: edges.map((e) => ({
      id: e.id,
      from: `n${e.from}`,
      to: `n${e.to}`,
      label: input.weighted ? String(e.weight) : undefined,
      directed,
      state: e.id === activeEdge ? 'current' : chosen.includes(e.id) ? 'chosen' : undefined,
    })),
    current: current < 0 ? undefined : `n${current}`,
    caption: '金色为当前执行点，蓝色为已发现，绿色为完成或选中的关系。',
  });
  const finish = (output: string, summary: string, result: ContestResult['result']) => ({
    frames: r.frames,
    output,
    summary,
    result,
  });
  if (id === 'dfs' || id === 'bfs') {
    const dist = Array(n).fill(-1) as number[],
      frontier: number[] = [];
    const add = (
      phase: string,
      title: string,
      explanation: string,
      u = -1,
      e = '',
      prediction?: Parameters<Recorder['add']>[0]['prediction']
    ) =>
      r.add({
        phase,
        title,
        explanation,
        metrics: [
          { label: '已发现', value: seen.filter(Boolean).length },
          { label: '检查邻接项', value: checks },
        ],
        prediction,
        panels: [
          graph(u, e),
          {
            kind: 'frontier',
            title: id === 'dfs' ? '递归调用栈' : '等待扩展的队列',
            mode: id === 'dfs' ? 'stack' : 'queue',
            values: [...frontier],
            caption:
              id === 'dfs'
                ? '栈顶在右侧；退出函数后回到前一层。'
                : '队首在左侧；发现顶点时就标记，避免重复入队。',
          },
          { kind: 'row', title: '发现顺序', values: [...order] },
          {
            kind: 'table',
            title: id === 'bfs' ? '最短边数与父节点' : '遍历树的父节点',
            columns: ['顶点', '父节点', id === 'bfs' ? '到起点边数' : '状态'],
            rows: parent.map((p, i) => [
              i,
              p < 0 ? '—' : p,
              id === 'bfs'
                ? dist[i] < 0
                  ? '不可达'
                  : dist[i]
                : done.has(i)
                  ? '已回退'
                  : seen[i]
                    ? '已发现'
                    : '未访问',
            ]),
            activeRow: u,
          },
        ],
      });
    if (id === 'dfs') {
      const visit = (u: number) => {
        seen[u] = true;
        order.push(u);
        frontier.push(u);
        add('enter', `进入顶点 ${u}`, '先标记，再探索邻接点；同一个顶点只进入一次。', u);
        for (const e of adj[u]) {
          checks++;
          const known = seen[e.to];
          add(
            'inspect',
            `检查 ${u} → ${e.to}`,
            known ? '邻接点已经发现，跳过这条探索分支。' : '邻接点尚未发现，下一步递归进入。',
            u,
            e.id,
            {
              question: '下一步是否递归进入这个邻接点？',
              choices: [
                { id: 'enter', label: '递归进入' },
                { id: 'skip', label: '跳过已访问点' },
              ],
              answer: known ? 'skip' : 'enter',
            }
          );
          if (!known) {
            parent[e.to] = u;
            parentEdge[e.to] = e.id;
            visit(e.to);
          }
        }
        frontier.pop();
        done.add(u);
        add(
          'backtrack',
          `离开顶点 ${u}`,
          frontier.length ? '这一层探索完成，回到调用栈的上一层。' : '起点的可达部分已全部探索。',
          frontier.at(-1) ?? -1
        );
      };
      visit(start);
      const path = seen[target] ? pathTo(parent, start, target) : [];
      r.add({
        phase: 'end',
        title: 'DFS 遍历完成',
        explanation: `只遍历起点 ${start} 的可达部分。目标路径是遍历树中的一条路径，不保证最短。`,
        metrics: [
          { label: '可达顶点', value: order.length },
          { label: '邻接项检查', value: checks },
        ],
        panels: [
          graph(-1, '', parentEdge.filter(Boolean), path),
          { kind: 'row', title: 'DFS 发现顺序', values: order },
          {
            kind: 'row',
            title: seen[target] ? '到目标的首次路径（不保证最短）' : '目标不可达',
            values: path,
          },
        ],
      });
      return finish(order.join(' '), 'DFS 发现顺序', { order, parent, path });
    }
    seen[start] = true;
    dist[start] = 0;
    frontier.push(start);
    order.push(start);
    add(
      'discover',
      `起点 ${start} 入队`,
      '起点的距离是 0。入队时标记，可避免同一点被多个父节点重复发现。',
      start
    );
    while (frontier.length) {
      const u = frontier.shift()!;
      add('dequeue', `队首 ${u} 出队`, '按先进先出的顺序扩展当前顶点。', u);
      for (const e of adj[u]) {
        checks++;
        const known = seen[e.to];
        add(
          'inspect',
          `检查 ${u} → ${e.to}`,
          known ? '已经发现，不再重复入队。' : `首次发现后距离将是 ${dist[u] + 1}。`,
          u,
          e.id,
          {
            question: '这个邻接点接下来要入队吗？',
            choices: [
              { id: 'enqueue', label: '标记并入队' },
              { id: 'skip', label: '跳过' },
            ],
            answer: known ? 'skip' : 'enqueue',
          }
        );
        if (!known) {
          seen[e.to] = true;
          parent[e.to] = u;
          parentEdge[e.to] = e.id;
          dist[e.to] = dist[u] + 1;
          order.push(e.to);
          frontier.push(e.to);
          add(
            'enqueue',
            `发现并入队 ${e.to}`,
            `dist[${e.to}] = dist[${u}] + 1 = ${dist[e.to]}。`,
            e.to,
            e.id
          );
        }
      }
      done.add(u);
      add('complete', `顶点 ${u} 扩展完成`, '队列中的后续顶点继续按层次扩展。', u);
    }
    const path = dist[target] < 0 ? [] : pathTo(parent, start, target);
    r.add({
      phase: 'end',
      title: dist[target] < 0 ? '目标不可达' : `最短路径包含 ${dist[target]} 条边`,
      explanation: '这是无权图的最短边数。带权最短路不能直接使用这个结论。',
      metrics: [
        { label: '已发现', value: order.length },
        { label: '最短边数', value: dist[target] },
      ],
      panels: [
        graph(
          -1,
          '',
          path.slice(1).map((v) => parentEdge[v]),
          path
        ),
        { kind: 'row', title: 'BFS 发现顺序', values: order },
        { kind: 'row', title: '最短路径', values: path },
        { kind: 'row', title: '各顶点的最短边数（-1 表示不可达）', values: dist },
      ],
    });
    return finish(String(dist[target]), '到目标的最短边数', { distance: dist, parent, path, order });
  }
  if (id === 'dijkstra') {
    if (edges.some((e) => e.weight < 0)) throw new Error('Dijkstra 只用于非负边权。');
    const dist = Array(n).fill(Infinity) as number[],
      heap = new MinHeap();
    dist[start] = 0;
    seen[start] = true;
    heap.push([0, start]);
    const add = (
      phase: string,
      title: string,
      explanation: string,
      u = -1,
      e = '',
      prediction?: Parameters<Recorder['add']>[0]['prediction']
    ) =>
      r.add({
        phase,
        title,
        explanation,
        prediction,
        metrics: [
          { label: '已确定顶点', value: done.size },
          { label: '检查边', value: checks },
        ],
        panels: [
          {
            ...graph(u, e),
            nodes: Array.from({ length: n }, (_, i) => ({
              id: `n${i}`,
              label: String(i),
              detail: `d=${dist[i] === Infinity ? '∞' : dist[i]}`,
              state: i === u ? 'current' : done.has(i) ? 'done' : seen[i] ? 'seen' : 'muted',
            })),
          } as ScenePanel,
          {
            kind: 'frontier',
            title: '优先队列（按距离展示）',
            mode: 'priority',
            values: heap.snapshot().map(([d, v]) => `${v}: ${d}`),
          },
          {
            kind: 'table',
            title: '最短距离与前驱',
            columns: ['顶点', '距离', '前驱'],
            rows: dist.map((d, i) => [i, d === Infinity ? '∞' : d, parent[i] < 0 ? '—' : parent[i]]),
            activeRow: u,
          },
        ],
      });
    add('start', '起点距离设为 0', '其余顶点暂时不可达，用 ∞ 表示。');
    while (heap.length) {
      const [d, u] = heap.pop()!;
      if (d !== dist[u]) {
        add('stale', `丢弃顶点 ${u} 的旧记录`, `队列距离 ${d} 已不是当前最优值 ${dist[u]}。`, u);
        continue;
      }
      done.add(u);
      add('settle', `确定顶点 ${u} 的最短距离`, `在非负边权下，当前最小距离 ${d} 不会再被改小。`, u);
      for (const e of adj[u]) {
        checks++;
        const candidate = d + e.weight,
          better = candidate < dist[e.to];
        add(
          'relax',
          `尝试松弛 ${u} → ${e.to}`,
          `${d} + ${e.weight} = ${candidate}，${better ? '可以改进' : '不能改进'}当前距离。`,
          u,
          e.id,
          {
            question: '是否更新终点的当前距离？',
            choices: [
              { id: 'update', label: '更新并入队' },
              { id: 'keep', label: '保持原值' },
            ],
            answer: better ? 'update' : 'keep',
          }
        );
        if (better) {
          dist[e.to] = candidate;
          seen[e.to] = true;
          parent[e.to] = u;
          parentEdge[e.to] = e.id;
          heap.push([candidate, e.to]);
          add(
            'update',
            `更新 dist[${e.to}] = ${candidate}`,
            '加入新记录，较旧的队列记录在弹出时再判断是否过期。',
            e.to,
            e.id
          );
        }
      }
    }
    const path = dist[target] === Infinity ? [] : pathTo(parent, start, target),
      answer = dist[target] === Infinity ? -1 : dist[target];
    add(
      'end',
      answer < 0 ? '目标不可达' : `目标最短距离为 ${answer}`,
      '结束后可查看所有顶点的距离，-1 输出表示目标不可达。'
    );
    r.frames[r.frames.length - 1].panels[0] = graph(
      -1,
      '',
      path.slice(1).map((v) => parentEdge[v]),
      path
    );
    return finish(String(answer), '到目标的最短距离', {
      distance: dist.map((d) => (Number.isFinite(d) ? d : null)),
      parent,
      path,
    });
  }
  if (id === 'topological') {
    const indegree = Array(n).fill(0) as number[],
      q: number[] = [];
    edges.forEach((e) => indegree[e.to]++);
    indegree.forEach((d, i) => {
      if (!d) {
        q.push(i);
        seen[i] = true;
      }
    });
    const add = (phase: string, title: string, explanation: string, u = -1, e = '') =>
      r.add({
        phase,
        title,
        explanation,
        metrics: [
          { label: '已输出', value: order.length },
          { label: '剩余顶点', value: n - order.length },
        ],
        panels: [
          graph(u, e),
          { kind: 'frontier', title: '当前入度为 0 的队列', mode: 'queue', values: q },
          { kind: 'row', title: '剩余入度', values: indegree },
          { kind: 'row', title: '拓扑序列', values: order },
        ],
      });
    add('start', '找出所有入度为 0 的顶点', '它们不再依赖尚未处理的前置顶点。');
    while (q.length) {
      const u = q.shift()!;
      order.push(u);
      seen[u] = true;
      done.add(u);
      add('remove', `输出顶点 ${u}`, '移除当前顶点对后继的依赖边。', u);
      for (const e of adj[u]) {
        indegree[e.to]--;
        add(
          'decrease',
          `入度[${e.to}] 减少到 ${indegree[e.to]}`,
          '只有剩余入度刚好变成 0，才加入可处理队列。',
          u,
          e.id
        );
        if (indegree[e.to] === 0) {
          q.push(e.to);
          seen[e.to] = true;
          add('enqueue', `顶点 ${e.to} 已无剩余前置依赖`, '加入队尾，等待处理。', e.to, e.id);
        }
      }
    }
    const cycle = order.length < n;
    add(
      'end',
      cycle ? '检测到有向环' : '拓扑排序完成',
      cycle
        ? '队列为空但还有顶点未输出，无法得到覆盖全部顶点的拓扑序。'
        : '每条有向边的起点都位于终点之前；拓扑序不一定唯一。'
    );
    return finish(cycle ? 'CYCLE' : order.join(' '), '拓扑序或环检测', { order, cycle });
  }
  const dsu = new DisjointSet(n),
    selected: string[] = [],
    rejected: string[] = [];
  let weight = 0;
  const sorted = [...edges].sort(
    (a, b) => a.weight - b.weight || a.from - b.from || a.to - b.to || a.id.localeCompare(b.id)
  );
  const add = (
    phase: string,
    title: string,
    explanation: string,
    e = '',
    prediction?: Parameters<Recorder['add']>[0]['prediction']
  ) =>
    r.add({
      phase,
      title,
      explanation,
      prediction,
      metrics: [
        { label: '已选边', value: selected.length },
        { label: '总权值', value: weight },
      ],
      panels: [
        {
          ...graph(-1, e, selected),
          edges: edges.map((edge) => ({
            id: edge.id,
            from: `n${edge.from}`,
            to: `n${edge.to}`,
            label: String(edge.weight),
            state:
              edge.id === e
                ? 'current'
                : selected.includes(edge.id)
                  ? 'chosen'
                  : rejected.includes(edge.id)
                    ? 'rejected'
                    : undefined,
          })),
        } as ScenePanel,
        {
          kind: 'table',
          title: '边按权值排序',
          columns: ['边', '权值', '状态'],
          rows: sorted.map((edge) => [
            `${edge.from}—${edge.to}`,
            edge.weight,
            selected.includes(edge.id) ? '已选' : rejected.includes(edge.id) ? '成环，跳过' : '待检查',
          ]),
          activeRow: sorted.findIndex((edge) => edge.id === e),
        },
        { kind: 'row', title: '并查集代表元', values: Array.from({ length: n }, (_, i) => dsu.find(i)) },
      ],
    });
  add('start', '先按边权从小到大排序', '每次仅接受连接两个不同连通块的边。');
  for (const e of sorted) {
    const separate = dsu.find(e.from) !== dsu.find(e.to);
    add(
      'inspect',
      `考虑边 ${e.from}—${e.to}，权值 ${e.weight}`,
      separate ? '两端属于不同连通块，可以合并。' : '两端已经连通，加入会形成环。',
      e.id,
      {
        question: '这条边应加入当前生成森林吗？',
        choices: [
          { id: 'take', label: '接受这条边' },
          { id: 'skip', label: '跳过成环边' },
        ],
        answer: separate ? 'take' : 'skip',
      }
    );
    if (separate) {
      dsu.union(e.from, e.to);
      selected.push(e.id);
      weight += e.weight;
      seen[e.from] = seen[e.to] = true;
      add('accept', '接受并合并两个连通块', '继续选择不成环的最小候选边。', e.id);
    } else {
      rejected.push(e.id);
      add('reject', '跳过这条成环边', '生成树不能包含环。', e.id);
    }
  }
  const connected = selected.length === n - 1;
  add(
    'end',
    connected ? `最小生成树权值 ${weight}` : '图不连通，无法形成生成树',
    connected
      ? '已选 n−1 条边并连接所有顶点。'
      : `当前得到最小生成森林，森林权值为 ${weight}；模板输出 DISCONNECTED。`
  );
  return finish(connected ? String(weight) : 'DISCONNECTED', '最小生成树或不可连通标记', {
    weight,
    selected,
    connected,
  });
}

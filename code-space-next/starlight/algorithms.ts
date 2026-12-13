import { $, $$, icon, esc, pad } from './common.ts';
import { replay } from './replay.ts';
import { predict } from './model.ts';
import { parseContestInput } from '../src/contest/input.ts';
import { solveGraph } from '../src/contest/graphs.ts';
import { solveKnapsack } from '../src/contest/dynamic.ts';
import { recorder, requireKind } from '../src/contest/types.ts';
import type { ContestFrame, ScenePanel } from '../src/contest/types.ts';

const positions = () => [
  [68, 155],
  [205, 60],
  [228, 257],
  [363, 140],
  [490, 50],
  [538, 228],
  [670, 115],
];
const links = () => ['0 1', '0 2', '1 3', '2 3', '2 5', '3 4', '3 5', '4 6', '5 6'];
let points = positions(),
  edges = links(),
  start = 0,
  capacity = 7,
  guided = true;
const modes = { dfs: '深度优先', bfs: '广度优先', knapsack: '0/1 背包' };
const items = '2 3;3 4;4 5;5 8';

export function algorithm(root: HTMLElement, topic: string) {
  const mode = topic === 'knapsack' || topic === 'bfs' ? topic : 'dfs',
    dp = mode === 'knapsack',
    dfs = mode === 'dfs';
  const data = () =>
    parseContestInput(
      mode,
      dp
        ? { capacity: String(capacity), items }
        : {
            n: String(points.length),
            edges: edges.join(';'),
            start: String(start),
            direction: 'undirected',
            target: '6',
          }
    );
  const solve = () =>
    mode === 'knapsack'
      ? solveKnapsack(requireKind(data(), 'knapsack'), recorder())
      : solveGraph(mode, requireKind(data(), 'graph'), recorder());
  let frames = solve().frames,
    editing = false,
    pending = -1,
    answers = new Map<number, string>();
  root.innerHTML = `<div class="workspace algorithms">
 <div class="work-head"><div class="row"><h1>算法空间</h1><span class="slash"></span>
 <div class="mode-list">${Object.entries(modes)
   .map(([id, name]) => `<a class="${id === mode ? 'active' : ''}" href="#/algorithms/${id}">${name}</a>`)
   .join('')}</div></div>
 <div class="segments"><button id="free">自由探索</button><button id="guide">先想一步</button></div></div>
 <div class="lab">
  <div class="experiment">
   <div class="pane-label">
   ${dp ? `<span>背包容量　<b id="capacity">${capacity}</b></span><input type="range" min="1" max="10" value="${capacity}" id="amount" aria-label="背包容量">` : `<span>起点 <b id="origin">${start}</b>　·　目标 6</span><button class="plain" id="edges">${icon('edit', 15)} 修改连线</button>`}
   <button class="plain" id="restart">${icon('start', 15)} 还原</button></div>
   <div class="visual" id="diagram"></div><div id="how"></div>
  </div>
  <div class="notes"><div id="event" aria-live="polite"></div><div id="question"></div><div id="data"></div></div>
 </div><div id="transport"></div>
 <details class="guide-notes"><summary>${icon('book')}　实验笔记　·　${dp ? '为什么只能看上一行？' : dfs ? '走到尽头，为什么要返回？' : '为什么用队列可以找到最短路？'}</summary>
 <p>${dp ? '每一行只增加一件可用物品。选了这件物品，剩余容量就要去上一行查，才能保证同一件物品不会被选两次。点任意一格，比较取与不取的两个来源。' : '这张图中的边都可以双向通行。若有多个邻点，按编号从小到大依次检查。' + (dfs ? '沿着一条路走到底，当前顶点没有新邻点时，退回调用它的那个顶点。想想看，第一次抵达目标 6 的路径一定最短吗？换成广度优先再比较。' : '最先进入队列的顶点也最早离开。起点的邻点全都进队之后，才会轮到更远的一层。每条边的代价相同，第一次发现某个顶点就找到了到达它的最少边数。')}</p></details></div>`;
  const d = $('#diagram'),
    info = $('#how');
  const player = replay($('#transport'), show);
  function show(i: number) {
    const original = frames[i],
      guess = answers.get(i),
      f = predict(original, guided, guess);
    const ask = guided && !!original.prediction;
    $('#event').innerHTML =
      `<div class="mini">STEP　${pad(i + 1)}　／　${modes[mode]}</div><h2>${esc(f.title)}</h2>
   <p>${esc(f.explanation)}</p>`;
    const question = $('#question');
    const q = original.prediction;
    if (ask && q) {
      question.innerHTML = `<h3>${esc(q.question)}</h3><div class="choices">${q.choices.map((c, k) => `<button data-answer="${c.id}" class="${guess === c.id ? 'selected' : ''}" ${guess ? 'disabled' : ''}>${k === 0 ? 'A' : 'B'}　${esc(c.label)}</button>`).join('')}</div>
      ${guess ? `<div class="${guess === q.answer ? 'pass' : 'fail'}">${guess === q.answer ? '判断正确。' : '再想一想，正确选择是「' + esc(q.choices.find((c) => c.id === q.answer)?.label) + '」。'}</div>` : ''}`;
      $$('[data-answer]').forEach(
        (b) =>
          (b.onclick = () => {
            answers.set(i, b.dataset.answer!);
            player.jump(i);
          })
      );
    } else question.innerHTML = '';
    if (dp) matrix(f);
    else graph(f);
    return ask && !guess;
  }
  function reload(toEnd = false) {
    frames = solve().frames;
    answers.clear();
    pending = -1;
    player.load(frames.length, toEnd ? frames.length - 2 : 0);
  }
  function switchMode(b: boolean) {
    guided = b;
    $('#guide').classList.toggle('active', b);
    $('#free').classList.toggle('active', !b);
    $('#guide').setAttribute('aria-pressed', String(b));
    $('#free').setAttribute('aria-pressed', String(!b));
    if (b) answers.clear();
  }
  $('#guide').onclick = () => {
    switchMode(true);
    const k = frames.findIndex((f, i) => i >= player.index && f.prediction);
    player.jump(k >= 0 ? k : frames.findIndex((f) => f.prediction));
  };
  $('#free').onclick = () => {
    switchMode(false);
    player.jump(player.index);
  };
  function matrix(f: ContestFrame) {
    const m = f.panels.find((p) => p.kind === 'matrix')!;
    const table = f.panels.find((p) => p.kind === 'table');
    const source = m.sources ?? [],
      [row, col] = m.active ?? [-1, -1];
    const html = m.values
      .map(
        (line, r) =>
          `<tr><th>${r}</th>${line
            .map((v, c) => {
              const sourceIndex = source.findIndex(([i, j]) => i === r && j === c);
              const active = r === row && c === col;
              const cls = active
                ? 'current'
                : sourceIndex === 0
                  ? 'skip'
                  : sourceIndex === 1
                    ? 'take'
                    : m.chosen?.some(([i, j]) => i === r && j === c)
                      ? 'chosen'
                      : '';
              return `<td><button class="${cls}" aria-label="前 ${r} 件，容量 ${c}" data-cell="${r === 0 ? 0 : (r - 1) * (capacity + 1) + c + 1}">${v ?? (active ? '?' : '·')}</button></td>`;
            })
            .join('')}</tr>`
      )
      .join('');
    d.innerHTML = `<div class="matrix"><div class="objects">${(table?.rows ?? items.split(';').map((v, i) => [i + 1, ...v.split(' ')])).map(([idx, w, v]) => `<span class="${idx === row ? 'active' : ''}">物品 ${idx}　<b>${w}</b> / ${v}</span>`).join('')}</div>
    <span class="subtle">物品按「重量 / 价值」标注　·　行是物品数，列是容量</span>
    <div class="scroll-table"><table><thead><tr><th>i / c</th>${m.columns.map((c) => `<th>${c}</th>`).join('')}</tr></thead>
    <tbody>${html}</tbody></table></div></div>`;
    $$('[data-cell]').forEach((el) => (el.onclick = () => player.jump(+el.dataset.cell!)));
    info.innerHTML = `<span class="warm">◇ 当前格</span><span class="cold">◇ 不选</span><span class="mint">◇ 选入</span><span>点击表格回到该步</span>`;
    drawLinks();
    const candidates = source
      .map(
        ([r, c], k) =>
          `<div class="${k ? 'mint' : 'cold'}">${k ? '选入' : '不选'}　dp[${r}][${c}]${k ? ' + ' + table?.rows[row - 1][2] : ''} = ${m.values[r][c]}${k ? ' + ' + table?.rows[row - 1][2] : ''}</div>`
      )
      .join('');
    const result = f.panels.find((p) => p.kind === 'row');
    $('#data').innerHTML = candidates
      ? `<h4>上一行的来源</h4>${candidates}`
      : result
        ? `选中物品　${esc(result.values.join('、') || '无')}`
        : '从第 0 行开始，没有物品时价值为 0。';
  }
  function drawLinks() {
    const container = d.querySelector<HTMLElement>('.scroll-table');
    if (!container) return;
    container.querySelector('svg')?.remove();
    const end = container.querySelector<HTMLElement>('button.current');
    if (!end) return;
    const lines = ['skip', 'take']
      .map((cls, i) => {
        const b = container.querySelector<HTMLElement>('button.' + cls);
        if (!b) return '';
        const box = container.getBoundingClientRect(),
          a = b.getBoundingClientRect(),
          z = end.getBoundingClientRect();
        const x = a.left - box.left + a.width * 0.5 + container.scrollLeft,
          y = a.bottom - box.top - 4 + container.scrollTop;
        const tx = z.left - box.left + z.width * (i ? 0.28 : 0.62) + container.scrollLeft,
          ty = z.top - box.top + 6 + container.scrollTop;
        return `<path class="src${i}" d="M${x} ${y} C${x} ${y + 18} ${tx - 6} ${ty - 17} ${tx} ${ty}"/><circle cx="${tx}" cy="${ty}" r="2.6" fill="${i ? '#a8e9bf' : '#8bdbec'}"/>`;
      })
      .join('');
    container.insertAdjacentHTML(
      'beforeend',
      `<svg class="dp-links" width="1" height="1" aria-hidden="true">${lines}</svg>`
    );
  }
  const observer = dp ? new ResizeObserver(drawLinks) : undefined;
  observer?.observe(d);
  function drawStars(g: Extract<ScenePanel, { kind: 'graph' | 'tree' }>) {
    return `<svg viewBox="0 0 740 328" class="stargraph" aria-label="可拖动的无向图">
     <g class="guide-orbits"><ellipse cx="370" cy="155" rx="332" ry="101" transform="rotate(-8 370 155)"/><ellipse cx="370" cy="155" rx="290" ry="150" transform="rotate(23 370 155)"/></g>
     ${g.edges
       .map((edge) => {
         const [x, y] = points[+edge.from.slice(1)],
           [u, v] = points[+edge.to.slice(1)];
         return `<line data-a="${edge.from.slice(1)}" data-b="${edge.to.slice(1)}" x1="${x}" y1="${y}" x2="${u}" y2="${v}" class="edge ${edge.state ?? ''}"/>`;
       })
       .join('')}
     ${g.nodes
       .map(
         (
           node,
           i
         ) => `<g role="button" aria-label="顶点 ${i}" tabindex="0" class="node ${node.state} ${i === pending ? 'pending' : ''}" data-node="${i}" transform="translate(${points[i].join(' ')})">
       <circle class="target" r="35"/><circle r="29" class="orbit"/><path d="M0-38L5-19 0-24-5-19ZM0 38L-5 19 0 24 5 19ZM-38 0L-19-5-24 0-19 5ZM38 0L19 5 24 0 19-5Z"/>
       <circle r="21" class="planet"/><text y="7">${i}</text>${i === start ? '<circle r="25" class="origin"/>' : ''}</g>`
       )
       .join('')}</svg>`;
  }
  function graph(f: ContestFrame) {
    const g = f.panels.find((p): p is Extract<ScenePanel, { kind: 'graph' | 'tree' }> => p.kind === 'graph')!;
    d.innerHTML = drawStars(g);
    info.textContent = editing
      ? pending < 0
        ? '依次点两颗星，添加或移除连线。'
        : `已选 ${pending}，再点一颗星。`
      : '点击星点更换起点　·　拖动星点调整位置';
    const row = f.panels.find((p) => p.kind === 'row')!;
    const frontier = f.panels.find((p) => p.kind === 'frontier');
    const path = f.panels.filter((p) => p.kind === 'row')[1];
    $('#data').innerHTML =
      `<h4>${frontier ? (dfs ? '调用栈　／　栈顶在右' : '等待队列　／　队首在左') : '目标路径'}</h4>
    <div class="sequence">${(frontier?.values ?? path?.values ?? []).map((v) => `<span>${v}</span>`).join('') || (frontier ? '空' : '不可达')}</div>
    <h4>发现顺序</h4><div class="order">${row.values.join(' → ')}</div>`;
    const svg = d.querySelector('svg')!;
    svg.querySelectorAll<SVGGElement>('[data-node]').forEach((el, i) => {
      function choose() {
        if (!editing) {
          start = i;
          $('#origin').textContent = String(start);
          reload();
          return;
        }
        if (pending < 0) {
          pending = i;
          player.jump(player.index);
          return;
        }
        if (pending !== i) {
          const key = [pending, i].sort((a, b) => a - b).join(' ');
          edges = edges.includes(key) ? edges.filter((a) => a !== key) : [...edges, key];
        }
        reload();
      }
      el.onkeydown = (e) => {
        if (['Enter', ' '].includes(e.key)) {
          e.preventDefault();
          e.stopPropagation();
          choose();
          d.querySelector<SVGGElement>(`[data-node="${i}"]`)?.focus();
        }
      };
      let down: [number, number] | undefined,
        drag = false;
      el.onpointerdown = (e) => {
        if (e.button !== 0 || !e.isPrimary) return;
        player.pause();
        el.setPointerCapture(e.pointerId);
        down = [e.clientX, e.clientY];
        drag = false;
      };
      el.onpointermove = (e) => {
        if (!down || !el.hasPointerCapture(e.pointerId) || editing) return;
        if (!drag && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 5) return;
        drag = true;
        const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM()!.inverse());
        const x = Math.max(32, Math.min(708, pt.x)),
          y = Math.max(32, Math.min(296, pt.y));
        if (points.some(([u, v], j) => i !== j && Math.hypot(x - u, y - v) < 59)) return;
        points[i] = [x, y];
        el.setAttribute('transform', `translate(${x} ${y})`);
        for (const [attr, n] of [
          ['a', '1'],
          ['b', '2'],
        ])
          svg.querySelectorAll(`[data-${attr}="${i}"]`).forEach((edge) => {
            edge.setAttribute('x' + n, String(x));
            edge.setAttribute('y' + n, String(y));
          });
      };
      el.onpointerup = () => {
        if (down && !drag) choose();
        down = undefined;
      };
      el.onpointercancel = () => {
        down = undefined;
      };
    });
  }
  if (dp) {
    const amount = $<HTMLInputElement>('#amount');
    amount.oninput = () => {
      capacity = +amount.value;
      $('#capacity').textContent = amount.value;
      reload(true);
    };
    $('#restart').onclick = () => {
      amount.value = '7';
      capacity = 7;
      $('#capacity').textContent = '7';
      reload();
    };
  } else {
    $('#edges').onclick = () => {
      editing = !editing;
      pending = -1;
      $('#edges').textContent = editing ? '完成连线' : '修改连线';
      player.jump(player.index);
    };
    $('#restart').onclick = () => {
      points = positions();
      edges = links();
      start = 0;
      $('#origin').textContent = '0';
      editing = false;
      $('#edges').textContent = '修改连线';
      reload();
    };
  }
  switchMode(guided);
  player.load(frames.length, dp ? frames.length - 2 : 0);
  return () => {
    observer?.disconnect();
    player.destroy();
  };
}

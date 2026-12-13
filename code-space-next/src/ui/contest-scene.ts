import type { ContestFrame, ScenePanel, SceneNode } from '../contest/types.ts';
import { esc, icon } from './icons.ts';
const NS = 'http://www.w3.org/2000/svg';
type GraphPanel = Extract<ScenePanel, { kind: 'graph' | 'tree' }>;
// 以编号最小的点为基准固定图的方向，切换起点或 DFS / BFS 时保留同一张图。
function layeredPlot(panel: GraphPanel): Plot | undefined {
  const first = panel.nodes[0];
  if (!first) return;
  const layers = [[first.id]];
  const seen = new Set([first.id]);
  for (const layer of layers) {
    const next: string[] = [];
    for (const { from, to } of panel.edges) {
      const id = layer.includes(from) ? to : layer.includes(to) ? from : undefined;
      if (id && !seen.has(id)) {
        next.push(id);
        seen.add(id);
      }
    }
    if (next.length > 4 || layers.length > 8) return;
    if (next.length) layers.push(next);
  }
  if (seen.size !== panel.nodes.length || layers.length < 2) return;
  const plot: Plot = new Map();
  layers.forEach((layer, i) =>
    layer.forEach((id, row) => {
      plot.set(id, {
        x: 105 + (790 * i) / (layers.length - 1),
        y: 225 + (row - (layer.length - 1) / 2) * Math.min(245, 308 / Math.max(1, layer.length - 1)),
      });
    })
  );
  return plot;
}
function positions(panel: GraphPanel) {
  const map = new Map<string, { x: number; y: number }>();
  if (panel.kind === 'graph') {
    const count = panel.nodes.length;
    panel.nodes.forEach((node, i) => {
      const angle = -Math.PI / 2 + (i * Math.PI * 2) / Math.max(1, count);
      map.set(node.id, {
        x: 500 + Math.cos(angle) * (count < 3 ? 180 : 340),
        y: 235 + Math.sin(angle) * 165,
      });
    });
    return map;
  }
  const children = new Map<string, SceneNode[]>();
  panel.nodes.forEach((node) => {
    if (node.parent) {
      const list = children.get(node.parent) || [];
      list.push(node);
      children.set(node.parent, list);
    }
  });
  const roots = panel.nodes.filter((node) => !node.parent),
    leaves = new Map<string, number>();
  const count = (node: SceneNode): number => {
    const value = (children.get(node.id) || []).reduce((sum, c) => sum + count(c), 0) || 1;
    leaves.set(node.id, value);
    return value;
  };
  const total = roots.reduce((sum, node) => sum + count(node), 0) || 1;
  let maxDepth = 0;
  const depths = new Map<string, number>();
  const depth = (node: SceneNode, d: number) => {
    depths.set(node.id, d);
    maxDepth = Math.max(maxDepth, d);
    for (const child of children.get(node.id) || []) depth(child, d + 1);
  };
  roots.forEach((node) => depth(node, 0));
  const lay = (node: SceneNode, left: number, right: number) => {
    map.set(node.id, {
      x: (left + right) / 2,
      y: 55 + (depths.get(node.id) || 0) * Math.max(65, 340 / Math.max(1, maxDepth)),
    });
    let x = left;
    for (const child of children.get(node.id) || []) {
      const span = ((right - left) * leaves.get(child.id)!) / leaves.get(node.id)!;
      lay(child, x, x + span);
      x += span;
    }
  };
  let x = 45;
  roots.forEach((node) => {
    const span = (910 * leaves.get(node.id)!) / total;
    lay(node, x, x + span);
    x += span;
  });
  return map;
}
export type Plot = Map<string, { x: number; y: number }>;
export type SceneActions = {
  positions: Plot;
  pick?: (index: number) => void;
  seekCell?: (key: string) => void;
  pause: () => void;
};

class GraphPainter {
  private panel?: GraphPanel;
  private svg: SVGSVGElement;
  private nodes = new Map<string, SVGGElement>();
  private tree: boolean;
  private key: number;
  private actions: SceneActions;
  constructor(host: HTMLElement, tree: boolean, key: number, actions: SceneActions) {
    this.tree = tree;
    this.key = key;
    this.actions = actions;
    host.innerHTML = `<div class="scene-graph-viewport"><svg class="contest-graph" viewBox="0 0 1000 460" role="img"><defs><marker id="scene-arrow-${key}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 10 5 0 10Z" fill="#819eb8"/></marker></defs><g class="scene-edges"></g><g class="scene-nodes"></g><circle class="graph-cursor" r="34" cx="0" cy="0" fill="none"/></svg></div><div class="scene-graph-legend"><span><i class="gold"></i>当前位置</span><span><i class="cyan"></i>候选／已发现</span><span><i class="mint"></i>完成／已选关系</span></div>`;
    this.svg = host.querySelector('svg')!;
  }
  private interactiveNode(node: SVGGElement, id: string) {
    this.svg.setAttribute('role', 'group');
    node.dataset.point = id;
    node.setAttribute('tabindex', '0');
    node.setAttribute('role', 'button');
    let drag: { x: number; y: number; moved: boolean } | undefined;
    const select = () => this.actions.pick?.(Number(id.slice(1)));
    node.onkeydown = (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        select();
      }
    };
    node.onpointerdown = (e) => {
      if (e.button !== 0 || !e.isPrimary) return;
      this.actions.pause();
      drag = { x: e.clientX, y: e.clientY, moved: false };
      node.setPointerCapture(e.pointerId);
    };
    node.onpointermove = (e) => {
      if (!drag || !this.panel || !node.hasPointerCapture(e.pointerId)) return;
      if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5) return;
      drag.moved = true;
      this.svg.classList.add('positioning');
      const m = this.svg.getScreenCTM();
      if (!m) return;
      const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
      const x = Math.min(942, Math.max(58, pt.x)),
        y = Math.min(396, Math.max(60, pt.y));
      if ([...this.actions.positions].some(([key, p]) => key !== id && Math.hypot(p.x - x, p.y - y) < 81))
        return;
      this.actions.positions.set(id, { x, y });
      this.paint(this.panel);
    };
    const release = () => {
      drag = undefined;
      this.svg.classList.remove('positioning');
    };
    node.onpointerup = () => {
      const pick = drag && !drag.moved;
      release();
      if (pick) select();
    };
    node.onlostpointercapture = release;
    node.onpointercancel = release;
  }
  paint(panel: GraphPanel) {
    this.panel = panel;
    this.svg.setAttribute(
      'aria-label',
      `${panel.title}，${panel.nodes.length} 个节点、${panel.edges.length} 条关系${panel.current ? `，当前位置 ${panel.nodes.find((node) => node.id === panel.current)?.label}` : ''}。${panel.caption || ''}`
    );
    const saved = this.actions.positions;
    const editable = this.actions.pick && !this.tree;
    if (editable && saved.size !== panel.nodes.length) {
      saved.clear();
      for (const [id, point] of layeredPlot(panel) ?? positions(panel)) saved.set(id, point);
    }
    const p = editable ? saved : positions(panel);
    this.svg.setAttribute(
      'viewBox',
      `0 0 1000 ${this.tree ? Math.max(460, ...Array.from(p.values(), (point) => point.y + 55)) : 460}`
    );
    const radius = this.tree ? 27 : 25;
    const idSet = new Set(panel.nodes.map((node) => node.id));
    for (const [id, node] of this.nodes)
      if (!idSet.has(id)) {
        node.remove();
        this.nodes.delete(id);
      }
    const pairCounts = new Map<string, number>();
    this.svg.querySelector('.scene-edges')!.innerHTML = panel.edges
      .map((edge) => {
        const a = p.get(edge.from),
          b = p.get(edge.to);
        if (!a || !b) return '';
        const pair = [edge.from, edge.to].sort().join('-'),
          index = pairCounts.get(pair) || 0;
        pairCounts.set(pair, index + 1);
        const dx = b.x - a.x,
          dy = b.y - a.y,
          length = Math.hypot(dx, dy) || 1;
        let d: string, lx: number, ly: number;
        if (edge.from === edge.to) {
          d = `M ${a.x + 14} ${a.y - 20} C ${a.x + 90} ${a.y - 95} ${a.x + 85} ${a.y + 45} ${a.x + 20} ${a.y + 10}`;
          lx = a.x + 71;
          ly = a.y - 32;
        } else {
          const curve = index ? 28 * (index % 2 ? 1 : -1) : 0;
          const x1 = a.x + (dx / length) * radius,
            y1 = a.y + (dy / length) * radius,
            x2 = b.x - (dx / length) * (radius + 5),
            y2 = b.y - (dy / length) * (radius + 5);
          const mx = (a.x + b.x) / 2 - (dy / length) * curve,
            my = (a.y + b.y) / 2 + (dx / length) * curve;
          d = `M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`;
          lx = mx - (dy / length) * 13;
          ly = my + (dx / length) * 13;
        }
        return `<g class="scene-edge ${edge.state || ''}" data-edge-id="${edge.id}"><path d="${d}" ${edge.directed ? `marker-end="url(#scene-arrow-${this.key})"` : ''}/>${edge.label ? `<text x="${lx}" y="${ly}" text-anchor="middle">${esc(edge.label)}</text>` : ''}</g>`;
      })
      .join('');
    const leaves = panel.nodes.filter((n) => !panel.nodes.some((c) => c.parent === n.id)).length;
    const width = Math.max(48, Math.min(94, 860 / Math.max(1, leaves) - 7));
    for (const info of panel.nodes) {
      let node = this.nodes.get(info.id);
      if (!node) {
        node = document.createElementNS(NS, 'g');
        node.innerHTML = this.tree
          ? `<rect class="node-body" x="${-width / 2}" y="-23" width="${width}" height="46" rx="6"/><text class="node-label" text-anchor="middle"/><text class="node-detail" text-anchor="middle"/><text class="node-terminal" text-anchor="end"/>`
          : '<circle class="node-halo" r="45"/><circle class="node-orbit" r="34"/><path class="star-mark" d="M0 -44L4 -35L0 -30L-4 -35Z"/><circle class="node-body" r="25"/><text class="node-label" text-anchor="middle" y="6"/><text class="node-detail" text-anchor="middle" y="45"/>';
        if (this.actions.pick && !this.tree) this.interactiveNode(node, info.id);
        this.nodes.set(info.id, node);
        this.svg.querySelector('.scene-nodes')!.append(node);
      }
      const xy = p.get(info.id)!;
      node.style.transform = `translate(${xy.x}px,${xy.y}px)`;
      node.setAttribute('class', `scene-node ${info.state || ''}`);
      node.setAttribute('aria-label', `${info.label}${info.detail ? '，' + info.detail : ''}`);
      node.querySelector('.node-label')!.textContent = info.label;
      node.querySelector('.node-detail')!.textContent = info.detail || '';
      if (this.tree) {
        const rect = node.querySelector('rect')!;
        rect.setAttribute('x', String(-width / 2));
        rect.setAttribute('width', String(width));
        const label = node.querySelector('text')!;
        label.setAttribute('y', info.detail ? '-3' : '5');
        label.setAttribute('font-size', width < 60 ? '11' : '14');
        node.querySelector('.node-detail')!.setAttribute('y', '14');
        const terminal = node.querySelector('.node-terminal')!;
        terminal.textContent = info.terminal ? '✦' : '';
        terminal.setAttribute('x', String(width / 2 - 3));
        terminal.setAttribute('y', '-16');
      }
    }
    const cursor = this.svg.querySelector<SVGCircleElement>('.graph-cursor')!,
      at = panel.current ? p.get(panel.current) : undefined;
    cursor.style.opacity = at ? '1' : '0';
    if (at) cursor.style.transform = `translate(${at.x}px,${at.y}px)`;
  }
}
export class ContestScene {
  private hosts: HTMLElement[] = [];
  private graphs = new Map<number, GraphPainter>();
  private root: HTMLElement;
  private actions: SceneActions;
  constructor(root: HTMLElement, actions: SceneActions) {
    this.root = root;
    this.actions = actions;
  }
  paint(frame: ContestFrame, previous?: ContestFrame) {
    while (this.hosts.length > frame.panels.length) {
      this.graphs.delete(this.hosts.length - 1);
      this.hosts.pop()!.remove();
    }
    frame.panels.forEach((panel, i) => {
      let host = this.hosts[i];
      if (!host) {
        host = document.createElement('section');
        host.className = 'scene-panel';
        host.innerHTML =
          '<h3 class="scene-panel-title"></h3><div class="scene-panel-content"></div><p class="scene-panel-caption"></p>';
        this.root.append(host);
        this.hosts.push(host);
      }
      const body = host.querySelector<HTMLElement>('.scene-panel-content')!;
      if (host.dataset.kind !== panel.kind) {
        host.dataset.kind = panel.kind;
        body.innerHTML = '';
        delete body.dataset.matrixSize;
        delete body.dataset.stringSignature;
        this.graphs.delete(i);
      }
      host.querySelector('h3')!.textContent = panel.title;
      host.querySelector('p')!.textContent = panel.caption || '';
      const prev = previous?.panels[i];
      if (panel.kind === 'graph' || panel.kind === 'tree') {
        let graph = this.graphs.get(i);
        if (!graph) {
          graph = new GraphPainter(body, panel.kind === 'tree', i, this.actions);
          this.graphs.set(i, graph);
        }
        graph.paint(panel);
      } else if (panel.kind === 'row') {
        body.innerHTML = `<div class="scene-row">${panel.values.map((v, j) => `<div class="scene-value ${panel.active?.includes(j) ? 'active' : ''} ${panel.chosen?.includes(j) ? 'chosen' : ''} ${prev?.kind === 'row' && prev.values[j] !== v ? 'changed' : ''}"><b>${esc(v)}</b>${panel.indexBase === undefined ? '' : `<small>[${j + panel.indexBase}]</small>`}</div>`).join('')}</div>`;
      } else if (panel.kind === 'frontier') this.frontier(body, panel);
      else if (panel.kind === 'table') {
        body.innerHTML = `<div class="scene-table-scroll"><table class="scene-table"><thead><tr>${panel.columns.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${panel.rows.map((row, j) => `<tr class="${j === panel.activeRow ? 'active' : ''}">${row.map((v) => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
        const active = body.querySelector<HTMLElement>('tr.active'),
          scroll = body.querySelector<HTMLElement>('.scene-table-scroll')!;
        if (active) scroll.scrollTop = Math.max(0, active.offsetTop - scroll.clientHeight / 2);
      } else if (panel.kind === 'matrix') this.matrix(body, panel, prev);
      else if (panel.kind === 'formula')
        body.innerHTML = `<div class="scene-formula"><code>${esc(panel.expression)}</code>${icon('arrow')}<strong>${esc(panel.result)}</strong></div>`;
      else if (panel.kind === 'strings') this.strings(body, panel);
      else if (panel.kind === 'sieve') {
        body.innerHTML = `<div class="sieve-grid">${Array.from({ length: panel.limit + 1 }, (_, n) => `<span class="sieve-number ${n < 2 ? 'excluded' : panel.composite[n] ? 'composite' : panel.complete ? 'prime' : 'candidate'} ${n === panel.current ? 'current' : ''} ${n === panel.marked ? 'marking' : ''}" title="${n < 2 ? '不是素数' : panel.composite[n] ? '已标记合数' : panel.complete ? '素数' : '候选'}">${n}</span>`).join('')}</div>`;
      } else if (panel.kind === 'intervals') {
        const maximum = Math.max(...panel.items.map((item) => item.end), 1);
        const end = panel.selected.length
          ? panel.items.find((item) => item.id === panel.selected.at(-1))!.end
          : undefined;
        body.innerHTML = `<div class="interval-chart"><div class="interval-axis"><span>0</span><span>${maximum}</span></div>${end === undefined ? '' : `<div class="interval-cut" style="left:calc(95px + (100% - 95px) * ${end / maximum})"><span>上次结束 ${end}</span></div>`}${panel.items.map((item) => `<div class="interval-row ${panel.current === item.id ? 'current' : ''} ${panel.selected.includes(item.id) ? 'chosen' : ''} ${panel.rejected.includes(item.id) ? 'rejected' : ''}"><span>#${item.id} [${item.start},${item.end})</span><div><i style="left:${(item.start / maximum) * 100}%;width:${((item.end - item.start) / maximum) * 100}%" title="活动 ${item.id}，${item.start} 到 ${item.end}"><b>#${item.id}</b></i></div></div>`).join('')}</div>`;
      }
    });
  }
  private matrix(body: HTMLElement, panel: Extract<ScenePanel, { kind: 'matrix' }>, previous?: ScenePanel) {
    const signature = `${panel.rows.length}:${panel.columns.length}`;
    if (body.dataset.matrixSize !== signature) {
      body.dataset.matrixSize = signature;
      body.innerHTML = `<div class="matrix-scroll"><div class="matrix-core" style="min-width:calc(${panel.columns.length + 1} * clamp(33px,8.5vw,44px))"><table class="scene-matrix"><thead><tr><th>i / c</th>${panel.columns.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${panel.rows.map((name, r) => `<tr><th>${esc(name)}</th>${panel.columns.map((_, c) => `<td data-cell="${r},${c}"></td>`).join('')}</tr>`).join('')}</tbody></table><svg class="matrix-arrows" preserveAspectRatio="none" aria-hidden="true"></svg></div></div>`;
    }
    panel.values.forEach((row, r) =>
      row.forEach((value, c) => {
        const cell = body.querySelector<HTMLElement>(`[data-cell="${r},${c}"]`)!;
        const text = value === null ? '·' : String(value);
        if (this.actions.seekCell && r > 0) {
          const target = cell.querySelector('button') ?? document.createElement('button');
          target.type = 'button';
          target.textContent = text;
          target.setAttribute('aria-label', `回看第 ${r} 行、容量 ${c} 的转移，当前值 ${value ?? '未知'}`);
          target.onclick = () => this.actions.seekCell?.(`${r},${c}`);
          if (!target.parentElement) cell.append(target);
        } else cell.textContent = text;
        cell.classList.toggle('active', panel.active?.[0] === r && panel.active?.[1] === c);
        cell.classList.toggle('source', !!panel.sources?.some((p) => p[0] === r && p[1] === c));
        cell.classList.toggle('chosen', !!panel.chosen?.some((p) => p[0] === r && p[1] === c));
        cell.classList.toggle(
          'changed',
          previous?.kind === 'matrix' && previous.values[r]?.[c] !== value && value !== null
        );
      })
    );
    const svg = body.querySelector<SVGSVGElement>('svg')!,
      core = body.querySelector<HTMLElement>('.matrix-core')!;
    svg.setAttribute('viewBox', `0 0 ${core.offsetWidth} ${core.offsetHeight}`);
    if (panel.active && panel.sources?.length) {
      const base = core.getBoundingClientRect();
      const target = body
        .querySelector<HTMLElement>(`[data-cell="${panel.active.join(',')}"]`)!
        .getBoundingClientRect();
      const x = target.left - base.left + target.width / 2,
        y = target.top - base.top + target.height / 2;
      const viewport = core.parentElement!;
      const left = target.left - base.left;
      if (left < viewport.scrollLeft || left + target.width > viewport.scrollLeft + viewport.clientWidth) {
        viewport.scrollLeft = Math.max(0, left + target.width - viewport.clientWidth + 6);
      }
      svg.innerHTML = panel.sources
        .map((source) => {
          const cell = body
            .querySelector<HTMLElement>(`[data-cell="${source.join(',')}"]`)!
            .getBoundingClientRect();
          const sx = cell.left - base.left + cell.width / 2,
            sy = cell.top - base.top + cell.height / 2;
          const edge = (sy + y) / 2;
          const dx = Math.abs(x - sx) < 1 ? 0 : -Math.sign(x - sx) * Math.min(16, target.width * 0.24);
          const tx = x + dx;
          // 让连线沿行间的空隙走，数字和触摸区域都保持清晰。
          return `<path class="${dx === 0 ? 'inherit' : 'take'}" d="M ${sx} ${sy + 11} C ${sx} ${edge + 5}, ${tx} ${edge - 5}, ${tx} ${y - 11}"/>`;
        })
        .join('');
    } else svg.innerHTML = '';
  }
  private strings(body: HTMLElement, panel: Extract<ScenePanel, { kind: 'strings' }>) {
    const signature = JSON.stringify([panel.text, panel.pattern]);
    if (body.dataset.stringSignature !== signature) {
      body.dataset.stringSignature = signature;
      body.innerHTML = `<div class="string-scroll"><div class="string-stage" style="min-width:${Math.max(Math.max(panel.text.length, panel.pattern.length) * 32 + 20, 300)}px"><div class="text-line">${panel.text.map((char, i) => `<span data-text="${i}"><b>${esc(char === ' ' ? '␠' : char)}</b><small>${i}</small></span>`).join('')}</div><div class="pattern-line">${panel.pattern.map((char, i) => `<span data-pattern="${i}"><b>${esc(char === ' ' ? '␠' : char)}</b><small>${i}</small></span>`).join('')}</div></div></div>`;
    }
    body.querySelectorAll<HTMLElement>('[data-text]').forEach((el) => {
      const i = Number(el.dataset.text);
      el.classList.toggle('active', i === panel.textActive);
      el.classList.toggle('matched-start', panel.matches.includes(i));
    });
    body
      .querySelectorAll<HTMLElement>('[data-pattern]')
      .forEach((el) => el.classList.toggle('active', Number(el.dataset.pattern) === panel.patternActive));
    body.querySelector<HTMLElement>('.pattern-line')!.style.transform = `translateX(${panel.offset * 32}px)`;
    if (panel.textActive !== undefined) {
      const scroll = body.querySelector<HTMLElement>('.string-scroll')!,
        x = panel.textActive * 32;
      if (x < scroll.scrollLeft || x > scroll.scrollLeft + scroll.clientWidth - 50)
        scroll.scrollTo({
          left: Math.max(0, x - scroll.clientWidth / 2),
          behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
        });
    }
  }
  private frontier(body: HTMLElement, panel: Extract<ScenePanel, { kind: 'frontier' }>) {
    if (!body.querySelector('.frontier-track'))
      body.innerHTML =
        '<div class="frontier-caption"><span></span><small></small></div><div class="frontier-scroll"><div class="frontier-track"></div></div><span class="frontier-empty">空</span>';
    body.querySelector('.frontier-caption span')!.textContent =
      panel.mode === 'queue'
        ? '队首 → 队尾'
        : panel.mode === 'stack'
          ? '栈底 → 栈顶'
          : '优先队列内容（按距离展示）';
    body.querySelector('.frontier-caption small')!.textContent = `${panel.values.length} 项`;
    const track = body.querySelector<HTMLElement>('.frontier-track')!,
      keys = panel.values.map(
        (value, i) => `${value}:${panel.values.slice(0, i).filter((v) => v === value).length}`
      );
    const old = new Map(
      Array.from(track.children).map((el) => [(el as HTMLElement).dataset.key, el as HTMLElement])
    );
    for (const [key, el] of old) if (!keys.includes(key!)) el.remove();
    panel.values.forEach((value, i) => {
      let el = old.get(keys[i]);
      if (!el) {
        el = document.createElement('div');
        el.className = 'frontier-item entering';
        el.dataset.key = keys[i];
        track.append(el);
      } else el.classList.remove('entering');
      el.textContent = String(value);
      el.style.left = `${i * 82}px`;
      el.classList.toggle('frontier-head', i === 0 && panel.mode === 'queue');
      el.classList.toggle('frontier-top', i === panel.values.length - 1 && panel.mode === 'stack');
    });
    track.style.width = `${panel.values.length * 82}px`;
    body.querySelector<HTMLElement>('.frontier-empty')!.hidden = panel.values.length > 0;
  }
  dispose() {
    this.graphs.clear();
    this.hosts = [];
  }
}

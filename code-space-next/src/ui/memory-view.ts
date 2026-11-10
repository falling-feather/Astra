import type { TraceFrame, MemorySnapshot, MemoryNode, MemoryLink, MemoryField, DataValue } from '../types.ts';
import { esc, icon } from './icons.ts';
const labels = {
  stack: '名称与栈',
  static: '静态存储',
  heap: '动态分配',
  object: '对象',
  array: '序列对象',
  class: '类',
  function: '函数',
  literal: '只读字面量',
};
let nextMemoryView = 0;
function short(value: DataValue) {
  const result = typeof value === 'string' ? value : JSON.stringify(value);
  return result.length > 90 ? result.slice(0, 87) + '…' : result;
}
export function memoryFor(frame: TraceFrame): MemorySnapshot {
  const nodes: MemoryNode[] = (frame.memory?.nodes || []).map((node) => ({
    ...node,
    fields: node.fields.map((f) => ({ ...f })),
  }));
  const links: MemoryLink[] = (frame.memory?.links || []).map((link) => ({ ...link }));
  for (const link of links) {
    if (link.relation !== 'points-to') continue;
    const field = nodes
      .find((node) => node.id === link.from)
      ?.fields.find((field) => field.name === link.field);
    if (field) field.ref = link.to;
  }
  const known = new Set(nodes.map((n) => n.id));
  // C exports concrete storage nodes. Managed languages expose names and
  // object identities; do not invent numeric addresses for those objects.
  if (!nodes.some((n) => n.storage === 'stack' && n.address !== undefined))
    for (const scope of frame.scopes) {
      const id = scope.id,
        fields: MemoryField[] = scope.variables.map((v) => ({
          name: v.name,
          type: v.type,
          value: v.value,
          ref: v.objectId,
        }));
      nodes.unshift({
        id,
        label: scope.name,
        type: scope.kind === 'global' ? '静态／全局名称' : '当前作用域',
        storage: scope.kind === 'global' ? 'static' : 'stack',
        status: 'live',
        fields,
      });
      known.add(id);
      for (const variable of scope.variables)
        if (variable.objectId) {
          if (!known.has(variable.objectId)) {
            const value = variable.value;
            const entries = Array.isArray(value)
              ? value.map((v, i) => [`[${i}]`, v] as const)
              : value && typeof value === 'object'
                ? Object.entries(value)
                : [['值', value] as const];
            nodes.push({
              id: variable.objectId,
              label: variable.runtimeType || variable.type,
              type: variable.runtimeType || variable.type,
              storage: Array.isArray(value) ? 'array' : 'object',
              status: 'live',
              fields: entries.slice(0, 30).map(([name, value]) => ({ name, value })),
            });
            known.add(variable.objectId);
          }
          links.push({ from: id, field: variable.name, to: variable.objectId, relation: 'reference' });
        }
    }
  return {
    nodes,
    links: [
      ...new Map(
        links
          .filter((l) => known.has(l.from) && known.has(l.to))
          .map((l) => [`${l.from}:${l.field}:${l.to}`, l])
      ).values(),
    ],
    note:
      frame.memory?.note || '引用身份来自当前运行快照；不推测未采集的嵌套引用，也不把对象编号当作物理地址。',
  };
}
export class MemoryView {
  private nodes = new Map<string, HTMLElement>();
  private order = new Map<string, number>();
  private selected = '';
  private current: MemorySnapshot | undefined;
  private observer: ResizeObserver;
  private root: HTMLElement;
  private readonly arrowId = `memory-arrow-${++nextMemoryView}`;
  constructor(root: HTMLElement) {
    this.root = root;
    root.innerHTML = `<div class="memory-view-caption"><span>${icon('layers')}内存与对象关系</span><span>金色标记本步变化 · 点击节点跟随引用</span></div><div class="memory-scroll"><div class="memory-stage" data-columns="1"><svg class="memory-links" aria-hidden="true"><defs><marker id="${this.arrowId}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 10 5 0 10Z"/></marker></defs><g></g></svg><div class="memory-lane" data-lane="0" hidden><h3>名称与引用入口</h3></div><div class="memory-lane" data-lane="1" hidden><h3>目标数据与对象</h3></div><div class="memory-lane" data-lane="2" hidden><h3>类型、函数与字面量</h3></div></div></div><div class="memory-selection" role="status"></div><p class="memory-note"></p>`;
    root.addEventListener('click', this.click);
    this.observer = new ResizeObserver(() => this.edges());
    this.observer.observe(root);
  }
  private click = (event: Event) => {
    const button = (event.target as Element).closest<HTMLElement>('[data-memory-id]');
    if (!button) return;
    this.selected = this.selected === button.dataset.memoryId ? '' : button.dataset.memoryId!;
    this.highlight();
  };
  paint(frame: TraceFrame, previousFrame?: TraceFrame) {
    const snapshot = memoryFor(frame);
    this.current = snapshot;
    const previousNodes = new Map(
      (previousFrame ? memoryFor(previousFrame).nodes : []).map((node) => [node.id, node])
    );
    const pointerTargets = new Set(
      snapshot.links.filter((link) => link.relation === 'points-to').map((link) => link.to)
    );
    const usedLanes = new Set<number>();
    const ids = new Set(snapshot.nodes.map((n) => n.id));
    for (const [id, node] of this.nodes)
      if (!ids.has(id)) {
        node.remove();
        this.nodes.delete(id);
      }
    if (this.selected && !ids.has(this.selected)) this.selected = '';
    for (const info of snapshot.nodes) {
      if (!this.order.has(info.id)) this.order.set(info.id, this.order.size);
      let card = this.nodes.get(info.id);
      if (!card) {
        card = document.createElement('button');
        card.setAttribute('type', 'button');
        card.className = 'memory-card';
        card.dataset.memoryId = info.id;
        this.nodes.set(info.id, card);
      }
      const lane =
        info.storage === 'stack' || info.storage === 'static'
          ? pointerTargets.has(info.id)
            ? 1
            : 0
          : ['heap', 'object', 'array'].includes(info.storage)
            ? 1
            : 2;
      usedLanes.add(lane);
      const previous = previousNodes.get(info.id);
      const changedFields = new Set(
        info.fields
          .filter((field) => {
            const oldField = previous?.fields.find((old) => old.name === field.name);
            if (!oldField) return !!previousFrame;
            if (field.ref || oldField.ref) return field.ref !== oldField.ref;
            return (
              field.initialized !== oldField.initialized ||
              JSON.stringify(field.value) !== JSON.stringify(oldField.value)
            );
          })
          .map((field) => field.name)
      );
      card.className = `memory-card ${info.storage} ${info.status}${changedFields.size || (previous && previous.status !== info.status) ? ' memory-changed' : ''}`;
      card.innerHTML = `<header><span>${esc(info.label)}</span><small>${esc(labels[info.storage])}</small></header><div class="memory-card-meta"><code>${esc(info.type)}</code><span>${info.address === undefined ? esc(info.id) : '0x' + info.address.toString(16).padStart(8, '0')}${info.size === undefined ? '' : ` · ${info.size} B`}</span></div>${info.status === 'freed' ? '<div class="memory-lifetime">已释放 · 保留最后观察值</div>' : info.status === 'expired' ? '<div class="memory-lifetime">生存期已结束</div>' : ''}<dl>${info.fields
        .slice(0, 24)
        .map(
          (field) =>
            `<div data-memory-field="${esc(field.name)}" class="${field.ref ? 'has-reference' : ''} ${field.initialized === false ? 'not-initialized' : ''} ${changedFields.has(field.name) ? 'field-changed' : ''}"><dt>${esc(field.name)}</dt><dd title="${esc(short(field.value))}">${field.ref ? `<span class="reference-dot"></span>` : ''}${esc(short(field.value))}</dd></div>`
        )
        .join('')}</dl>${!info.fields.length ? '<p>当前没有可展开字段。</p>' : ''}`;
      const host = this.root.querySelector<HTMLElement>(`[data-lane="${lane}"]`)!;
      if (card.parentElement !== host) host.append(card);
      card.style.order = String(this.order.get(info.id));
    }
    const stage = this.root.querySelector<HTMLElement>('.memory-stage')!;
    stage.dataset.columns = String(Math.max(usedLanes.size, 1));
    stage
      .querySelectorAll<HTMLElement>('.memory-lane')
      .forEach((lane) => (lane.hidden = !usedLanes.has(Number(lane.dataset.lane))));
    this.root.querySelector<HTMLElement>('.memory-note')!.textContent = snapshot.note;
    this.highlight();
  }
  private highlight() {
    if (!this.current) return;
    const related = new Set([this.selected]);
    for (const edge of this.current.links)
      if (edge.from === this.selected || edge.to === this.selected) {
        related.add(edge.from);
        related.add(edge.to);
      }
    for (const [id, node] of this.nodes) {
      node.classList.toggle('selected', id === this.selected);
      node.setAttribute('aria-pressed', String(id === this.selected));
      node.classList.toggle('related', !!this.selected && related.has(id));
      node.classList.toggle('dimmed', !!this.selected && !related.has(id));
    }
    const selected = this.current.nodes.find((n) => n.id === this.selected);
    const details = this.root.querySelector<HTMLElement>('.memory-selection')!;
    details.innerHTML = selected
      ? `<b>${esc(selected.label)}</b><span>${esc(selected.type)}</span><code>${selected.address === undefined ? esc(selected.id) : '0x' + selected.address.toString(16)}</code><span>${selected.status === 'live' ? '当前有效' : selected.status === 'freed' ? '内存已释放' : '存储期已结束'}</span><span>${this.current.links.filter((l) => l.from === selected.id || l.to === selected.id).length} 条关系</span>`
      : '相同对象编号或相同有效目标表示别名；已释放、越界和未初始化状态不会伪装成普通数值。';
    this.edges();
  }
  private edges() {
    if (!this.current || !this.root.isConnected) return;
    const stage = this.root.querySelector<HTMLElement>('.memory-stage')!,
      svg = this.root.querySelector<SVGSVGElement>('.memory-links')!,
      base = stage.getBoundingClientRect();
    if (!base.width) return;
    svg.setAttribute('viewBox', `0 0 ${stage.clientWidth} ${stage.scrollHeight}`);
    svg.style.height = stage.scrollHeight + 'px';
    svg.querySelector('g')!.innerHTML = this.current.links
      .map((link) => {
        const a = this.nodes.get(link.from),
          b = this.nodes.get(link.to);
        if (!a || !b) return '';
        const field = a.querySelector<HTMLElement>(`[data-memory-field="${CSS.escape(link.field)}"]`) || a;
        const ar = field.getBoundingClientRect(),
          br = b.getBoundingClientRect();
        const targetOnLeft = br.right <= ar.left + 4;
        const sameLane = a.parentElement === b.parentElement;
        const x1 = (targetOnLeft ? ar.left : ar.right) - base.left,
          y1 = ar.top - base.top + ar.height / 2,
          x2 = (sameLane || targetOnLeft ? br.right : br.left) - base.left,
          y2 = br.top - base.top + Math.min(50, br.height / 2),
          curve = Math.max(30, Math.abs(x2 - x1) / 2);
        const target = this.current!.nodes.find((n) => n.id === link.to);
        const startCurve = x1 + (targetOnLeft ? -curve : curve);
        const endCurve = x2 + (sameLane || targetOnLeft ? curve : -curve);
        return `<path class="memory-link ${target?.status !== 'live' ? 'invalid' : ''} ${link.relation === 'inherits' ? 'inheritance' : ''} ${this.selected && (link.from === this.selected || link.to === this.selected) ? 'selected' : ''}" d="M${x1} ${y1} C${startCurve} ${y1},${endCurve} ${y2},${x2} ${y2}" marker-end="url(#${this.arrowId})"/>`;
      })
      .join('');
  }
  dispose() {
    this.observer.disconnect();
    this.root.removeEventListener('click', this.click);
    this.nodes.clear();
  }
  clear() {
    for (const node of this.nodes.values()) node.remove();
    this.nodes.clear();
    this.current = undefined;
    this.order.clear();
    this.selected = '';
    this.root.querySelectorAll<HTMLElement>('.memory-lane').forEach((lane) => (lane.hidden = true));
    this.root.querySelector('.memory-links g')!.innerHTML = '';
    this.root.querySelector('.memory-selection')!.textContent = '运行后将显示实际采集的内存与对象关系。';
  }
}

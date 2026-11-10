export class DisjointSet {
  parent: number[];
  size: number[];
  constructor(n: number) {
    this.parent = Array.from({ length: n }, (_, i) => i);
    this.size = Array(n).fill(1);
  }
  find(x: number, trace?: (node: number, phase: 'walk' | 'compress') => void): number {
    trace?.(x, 'walk');
    if (this.parent[x] !== x) {
      const root = this.find(this.parent[x], trace);
      if (this.parent[x] !== root) {
        this.parent[x] = root;
        trace?.(x, 'compress');
      }
      return root;
    }
    return x;
  }
  union(a: number, b: number, trace?: (node: number, phase: 'walk' | 'compress') => void) {
    let x = this.find(a, trace),
      y = this.find(b, trace);
    if (x === y) return false;
    if (this.size[x] < this.size[y]) [x, y] = [y, x];
    this.parent[y] = x;
    this.size[x] += this.size[y];
    return true;
  }
}
export class MinHeap {
  private items: [number, number][] = [];
  private less(a: [number, number], b: [number, number]) {
    return a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]);
  }
  push(value: [number, number]) {
    this.items.push(value);
    let i = this.items.length - 1;
    while (i > 0) {
      const p = Math.floor((i - 1) / 2);
      if (!this.less(this.items[i], this.items[p])) break;
      [this.items[i], this.items[p]] = [this.items[p], this.items[i]];
      i = p;
    }
  }
  pop() {
    if (!this.items.length) return undefined;
    const result = this.items[0],
      last = this.items.pop()!;
    if (this.items.length) {
      this.items[0] = last;
      let i = 0;
      while (true) {
        let j = i;
        for (const c of [i * 2 + 1, i * 2 + 2])
          if (c < this.items.length && this.less(this.items[c], this.items[j])) j = c;
        if (j === i) break;
        [this.items[i], this.items[j]] = [this.items[j], this.items[i]];
        i = j;
      }
    }
    return result;
  }
  get length() {
    return this.items.length;
  }
  snapshot() {
    return this.items.map((p) => [...p] as [number, number]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  }
}
export function pathTo(parent: number[], start: number, target: number) {
  const path: number[] = [];
  let v = target;
  for (let i = 0; i <= parent.length && v >= 0; i++) {
    path.unshift(v);
    if (v === start) return path;
    v = parent[v];
  }
  return [];
}

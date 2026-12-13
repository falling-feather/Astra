import type { ContestFrame, GraphInput } from '../contest/types.ts';

export function toggleLink(graph: GraphInput, from: number, to: number) {
  const at = graph.edges.findIndex(
    (e) => (e.from === from && e.to === to) || (!graph.directed && e.from === to && e.to === from)
  );
  const lines = graph.edges.map((e) => `${e.from} ${e.to}`);
  if (at === -1) lines.push(`${from} ${to}`);
  else lines.splice(at, 1);
  return lines.join('\n');
}

export function cellFrames(frames: ContestFrame[]) {
  const cells = new Map<string, number>();
  frames.forEach((frame, i) => {
    for (const p of frame.panels) {
      if (p.kind !== 'matrix' || !p.active) continue;
      const key = p.active.join(',');
      if (!cells.has(key)) cells.set(key, i);
    }
  });
  return cells;
}

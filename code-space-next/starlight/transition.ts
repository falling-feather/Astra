import type { TraceFrame } from '../src/types.ts';
export function transition(previous: TraceFrame, current: TraceFrame, steps: number, scrub = false) {
  const reverse = steps < 0;
  const [a, b] = reverse ? [current, previous] : [previous, current];
  if (steps === 0 || scrub) return { kind: 'still', reverse };
  if (Math.abs(steps) > 1) return { kind: 'jump', reverse };
  if (b.scopes.length > a.scopes.length) return { kind: 'call', reverse };
  if (b.scopes.length < a.scopes.length) return { kind: 'return', reverse };
  return { kind: 'change', reverse };
}

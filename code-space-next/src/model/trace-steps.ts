import type { TraceFrame } from '../types.ts';

export type TraceStepMode = 'compact' | 'detailed';

export interface TraceStep {
  from: number;
  to: number;
  kind:
    | 'start'
    | 'last'
    | 'state'
    | 'condition'
    | 'call'
    | 'return'
    | 'relation'
    | 'output'
    | 'yield'
    | 'exception'
    | 'end'
    | 'repeat';
  repetitions?: number;
}

interface Candidate extends TraceStep {
  repeatKey?: string;
}

function observed(frame: TraceFrame) {
  const stack = frame.scopes.filter((scope) => scope.kind !== 'global' && scope.kind !== 'class');
  const memory = frame.memory;
  return {
    stack: stack.map(({ id, name }) => [id, name]),
    state: JSON.stringify([frame.scopes, memory?.nodes, memory?.note]),
    relations: JSON.stringify([
      memory?.links ?? [],
      memory?.nodes
        .filter((node) => node.storage !== 'stack' || node.status !== 'live')
        .map(({ id, status }) => [id, status]) ?? [],
      frame.scopes.flatMap((scope) =>
        scope.variables
          .filter((variable) => variable.objectId !== undefined)
          .map(({ name, objectId }) => [scope.id, name, objectId])
      ),
    ]),
  };
}

function eventKind(
  frame: TraceFrame,
  prior: TraceFrame | undefined,
  state: ReturnType<typeof observed>,
  previous: ReturnType<typeof observed> | undefined
): TraceStep['kind'] | undefined {
  if (frame.kind === 'exception' || frame.kind === 'yield') return frame.kind;
  if (frame.phase === 'end' || frame.kind === 'end') return 'end';
  if (!prior || !previous) return 'start';
  if (frame.stdout !== prior.stdout || (frame.stderr ?? '') !== (prior.stderr ?? '')) return 'output';
  if (frame.kind === 'call' || state.stack.length > previous.stack.length) return 'call';
  if (
    (frame.kind === 'return' && (frame.phase === 'after' || frame.returnValue !== undefined)) ||
    state.stack.length < previous.stack.length
  )
    return 'return';
  if (state.relations !== previous.relations) return 'relation';
  if (frame.kind === 'condition' && (frame.phase === 'after' || frame.expression?.result !== undefined))
    return 'condition';
  if (state.state !== previous.state) return 'state';
}

function repeatAt(events: Candidate[], start: number) {
  const first = events[start].repeatKey;
  if (!first) return;
  // Only combine short, contiguous repetitions of the observed path.
  const maxLength = Math.min(24, Math.floor((events.length - start) / 3));
  for (let length = 1; length <= maxLength; length++) {
    const next = events[start + length].repeatKey;
    if (!next) break;
    if (next !== first) continue;
    const pattern = events.slice(start, start + length);
    let end = start + length;
    while (
      end + length <= events.length &&
      pattern.every((item, offset) => item.repeatKey === events[end + offset].repeatKey)
    )
      end += length;
    const count = (end - start) / length;
    if (count >= 3) return { length, end, count };
  }
}

export function compactTrace(frames: readonly TraceFrame[]): { steps: TraceStep[]; byFrame: number[] } {
  const events: Candidate[] = [];
  let previous: ReturnType<typeof observed> | undefined;
  for (const [index, frame] of frames.entries()) {
    const current = observed(frame);
    const kind =
      eventKind(frame, frames[index - 1], current, previous) ??
      (index === frames.length - 1 ? 'last' : undefined);
    previous = current;
    if (!kind) continue;
    const repeatKey =
      kind === 'state' || kind === 'condition'
        ? JSON.stringify([
            current.stack,
            kind,
            frame.line,
            frame.column,
            frame.phase,
            frame.source,
            frame.expression?.source,
            typeof frame.expression?.result,
            frame.expression?.result,
          ])
        : undefined;
    events.push({ from: (events.at(-1)?.to ?? -1) + 1, to: index, kind, repeatKey });
  }

  const steps: TraceStep[] = [];
  for (let index = 0; index < events.length;) {
    const repeat = repeatAt(events, index);
    const firstEnd = repeat ? index + repeat.length : index + 1;
    for (; index < firstEnd; index++) {
      const { from, to, kind } = events[index];
      steps.push({ from, to, kind });
    }
    if (repeat) {
      steps.push({
        from: events[index].from,
        to: events[repeat.end - 1].to,
        kind: 'repeat',
        repetitions: repeat.count - 1,
      });
      index = repeat.end;
    }
  }
  const byFrame = new Array<number>(frames.length);
  steps.forEach((step, index) => byFrame.fill(index, step.from, step.to + 1));
  return { steps, byFrame };
}

import type { TraceFrame, Variable } from '../types.ts';
export function changesAt(
  frames: TraceFrame[],
  index: number,
  referenceIndex = index - 1
): Map<string, { before: Variable['value'] | undefined; after: Variable['value'] }> {
  const previous = new Map<string, Variable['value']>(
    (frames[referenceIndex]?.scopes || []).flatMap((s) =>
      s.variables.map((v) => [`${s.id}:${v.name}`, v.value] as const)
    )
  );
  const changes = new Map<string, { before: Variable['value'] | undefined; after: Variable['value'] }>();
  for (const scope of frames[index]?.scopes || [])
    for (const variable of scope.variables) {
      const key = `${scope.id}:${variable.name}`;
      if (JSON.stringify(previous.get(key)) !== JSON.stringify(variable.value))
        changes.set(key, { before: previous.get(key), after: variable.value });
    }
  return changes;
}
export function stepOver(frames: TraceFrame[], index: number) {
  const callDepth = (frame: TraceFrame | undefined) =>
    frame?.scopes.filter((s) => s.kind !== 'global').length || 0;
  const depth = callDepth(frames[index]);
  for (let i = index + 1; i < frames.length; i++)
    if (
      callDepth(frames[i]) <= depth &&
      (frames[i].line !== frames[index].line || frames[i].phase !== frames[index].phase)
    )
      return i;
  return frames.length - 1;
}
export function valueText(value: Variable['value'] | undefined): string {
  if (value === undefined) return '未出现';
  if (typeof value === 'string') return ['未初始化', 'undefined'].includes(value) ? value : `"${value}"`;
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}

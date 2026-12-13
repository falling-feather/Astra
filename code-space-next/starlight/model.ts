import { arcTo } from './navigation.ts';
import type { TraceFrame } from '../src/types.ts';
import { compactTrace } from '../src/model/trace-steps.ts';
import { getLesson, publishedTeachingPack } from '../src/content/curriculum.ts';
import { parseTeachingPack } from '../src/model/teaching-pack.ts';
import type { ContestFrame } from '../src/contest/types.ts';

export const example = getLesson('c', 'functions')!;
export function cleanPack(
  raw: unknown = {
    ...publishedTeachingPack,
    lessons: publishedTeachingPack.lessons.filter((l) => l.language === 'c' && l.lessonId === example.id),
  }
) {
  const pack = parseTeachingPack(raw, (lang, id) => lang === 'c' && id === example.id);
  if (pack.lessons.length !== 1) throw new Error('请导入只含 C 语言「函数与返回值」的教学包。');
  return pack;
}
export const clockDelta = (a: number, b: number) => (arcTo(a, b) * 21600000) / Math.PI;
export function timeline(frames: TraceFrame[], detailed: boolean) {
  if (!detailed) return compactTrace(frames);
  return {
    steps: frames.map((f, i) => ({ from: i, to: i, kind: f.kind })),
    byFrame: frames.map((_, i) => i),
  };
}
export function findVariableChange(
  frames: TraceFrame[],
  index: number,
  scope: string,
  key: string,
  dir: -1 | 1
) {
  const value = (i: number) =>
    frames[i]?.scopes.find((s) => s.id === scope)?.variables.find((v) => v.name === key)?.value;
  for (let i = index + dir; i >= 0 && i < frames.length; i += dir) {
    if (value(i) !== undefined && JSON.stringify(value(i)) !== JSON.stringify(value(i - 1))) return i;
  }
  return -1;
}
export function predict(frame: ContestFrame, guided: boolean, answer?: string): ContestFrame {
  if (!guided || !frame.prediction || answer !== undefined) return frame;
  const view = structuredClone(frame);
  view.explanation = '先选出你的判断，再查看这一步的解释。';
  view.panels = view.panels.filter((p) => p.kind !== 'formula');
  for (const panel of view.panels)
    if (panel.kind === 'matrix' && panel.active) {
      const [i, c] = panel.active;
      panel.values[i][c] = null;
      view.title = `求 dp[${i}][${c}]`;
    }
  return view;
}

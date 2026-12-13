import type { Language, TraceResult } from './types.ts';
import type { TraceStepMode } from './model/trace-steps.ts';
export interface Draft {
  code: string;
  input: string;
  prediction: string;
  result?: TraceResult;
  previousResult?: TraceResult;
  frameIndex?: number;
  stepMode?: TraceStepMode;
  runCode?: string;
  runInput?: string;
  files?: Record<string, string>;
  runFiles?: Record<string, string>;
}
export const drafts = new Map<string, Draft>();
export const draftKey = (language: Language, lesson: string) => `${language}:${lesson}`;

export function toast(message: string) {
  let element = document.getElementById('toast');
  if (!element) {
    element = document.createElement('div');
    element.id = 'toast';
    element.setAttribute('role', 'status');
    document.body.append(element);
  }
  element.textContent = message;
  element.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => element?.classList.remove('visible'), 3500);
}
let toastTimer: ReturnType<typeof setTimeout>;

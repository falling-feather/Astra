export type Language = 'c' | 'python' | 'java' | 'javascript' | 'cpp';
export type RunLanguage = Language;
export type DataValue = null | boolean | number | string | DataValue[] | { [key: string]: DataValue };
export interface Variable {
  name: string;
  type: string;
  value: DataValue;
  objectId?: string;
  address?: number;
  runtimeType?: string;
}
export interface MemoryField {
  name: string;
  type?: string;
  value: DataValue;
  ref?: string;
  address?: number;
  initialized?: boolean;
}
export interface MemoryNode {
  id: string;
  label: string;
  type: string;
  storage: 'stack' | 'static' | 'heap' | 'object' | 'array' | 'class' | 'function' | 'literal';
  status: 'live' | 'freed' | 'expired';
  address?: number;
  size?: number;
  fields: MemoryField[];
}
export interface MemoryLink {
  from: string;
  field: string;
  to: string;
  relation: 'points-to' | 'reference' | 'inherits' | 'instance-of';
  offset?: number;
}
export interface MemorySnapshot {
  nodes: MemoryNode[];
  links: MemoryLink[];
  note: string;
}
export interface Scope {
  id: string;
  name: string;
  kind?: 'function' | 'global' | 'class';
  variables: Variable[];
}
export interface TraceFrame {
  id: number;
  line: number;
  column: number;
  phase: 'before' | 'after' | 'end';
  kind: 'statement' | 'condition' | 'call' | 'return' | 'output' | 'end' | 'yield' | 'exception';
  source: string;
  scopes: Scope[];
  stdout: string;
  stderr?: string;
  expression?: { source: string; result?: DataValue };
  memory?: MemorySnapshot;
  returnValue?: DataValue;
  exception?: { type: string; message: string };
}
export interface TraceResult {
  frames: TraceFrame[];
  stdout: string;
  stderr?: string;
  error?: string;
  elapsed: number;
  files?: Record<string, string>;
}
export interface RunRequest {
  language: RunLanguage;
  code: string;
  input: string;
  files?: Record<string, string>;
}
export const algorithmIds = ['bubble', 'selection', 'insertion', 'merge', 'linear', 'binary'] as const;
export type AlgorithmId = (typeof algorithmIds)[number];
export interface AlgorithmFrame {
  values: number[];
  ids: number[];
  active: number[];
  settled: number[];
  phase:
    | 'start'
    | 'compare'
    | 'swap'
    | 'move'
    | 'range'
    | 'found'
    | 'divide'
    | 'write'
    | 'merge'
    | 'choose'
    | 'end';
  title: string;
  explanation: string;
  comparisons: number;
  swaps: number;
  reductions: number;
  writes: number;
  round: number;
  next?: number[];
  range?: [number, number];
  target?: number;
  minimum?: number;
  auxiliary?: { start: number; values: (number | null)[] };
  mergeBounds?: [number, number, number];
  prediction?: { question: string; choices: { id: string; label: string }[]; answer: string };
}

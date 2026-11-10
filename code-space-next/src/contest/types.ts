import type { AlgorithmFrame, DataValue } from '../types.ts';

export const contestIds = [
  'dfs',
  'bfs',
  'backtrack',
  'dijkstra',
  'topological',
  'kruskal',
  'knapsack',
  'lis',
  'union-find',
  'fenwick',
  'segment-tree',
  'kmp',
  'trie',
  'gcd',
  'fast-power',
  'sieve',
  'prefix-sum',
  'interval-greedy',
] as const;
export type ContestId = (typeof contestIds)[number];
export function isContestId(id: string): id is ContestId {
  return (contestIds as readonly string[]).includes(id);
}
export interface Edge {
  id: string;
  from: number;
  to: number;
  weight: number;
}
export interface GraphInput {
  kind: 'graph';
  n: number;
  edges: Edge[];
  directed: boolean;
  weighted: boolean;
  start: number;
  target: number;
}
export interface ArrayInput {
  kind: 'array';
  values: number[];
}
export interface Operation {
  type: 'union' | 'find' | 'same' | 'add' | 'sum' | 'range' | 'set';
  args: number[];
}
export interface StructureInput {
  kind: 'structure';
  n: number;
  values: number[];
  operations: Operation[];
}
export interface KnapsackInput {
  kind: 'knapsack';
  items: { weight: number; value: number }[];
  capacity: number;
}
export interface TextInput {
  kind: 'text';
  text: string;
  pattern: string;
}
export interface TrieInput {
  kind: 'trie';
  words: string[];
  query: string;
}
export interface MathInput {
  kind: 'math';
  a: number;
  b: number;
  mod: number;
  limit: number;
}
export interface PrefixInput {
  kind: 'prefix';
  values: number[];
  queries: [number, number][];
}
export interface IntervalInput {
  kind: 'interval';
  intervals: { id: number; start: number; end: number }[];
}
export type ContestInput =
  | GraphInput
  | ArrayInput
  | StructureInput
  | KnapsackInput
  | TextInput
  | TrieInput
  | MathInput
  | PrefixInput
  | IntervalInput;
export interface SceneNode {
  id: string;
  label: string;
  detail?: string;
  state?: 'current' | 'seen' | 'done' | 'chosen' | 'muted';
  parent?: string;
  terminal?: boolean;
}
export interface SceneEdge {
  id: string;
  from: string;
  to: string;
  label?: string;
  state?: 'current' | 'chosen' | 'rejected';
  directed?: boolean;
}
export type ScenePanel =
  | {
      kind: 'graph' | 'tree';
      title: string;
      nodes: SceneNode[];
      edges: SceneEdge[];
      current?: string;
      caption?: string;
    }
  | {
      kind: 'row';
      title: string;
      values: (string | number)[];
      indexBase?: number;
      active?: number[];
      chosen?: number[];
      caption?: string;
    }
  | {
      kind: 'frontier';
      title: string;
      values: (string | number)[];
      mode: 'stack' | 'queue' | 'priority';
      caption?: string;
    }
  | {
      kind: 'matrix';
      title: string;
      columns: string[];
      rows: string[];
      values: (string | number | null)[][];
      active?: [number, number];
      sources?: [number, number][];
      chosen?: [number, number][];
      caption?: string;
    }
  | {
      kind: 'table';
      title: string;
      columns: string[];
      rows: (string | number)[][];
      activeRow?: number;
      caption?: string;
    }
  | { kind: 'formula'; title: string; expression: string; result: string; caption?: string }
  | {
      kind: 'strings';
      title: string;
      text: string[];
      pattern: string[];
      offset: number;
      textActive?: number;
      patternActive?: number;
      matches: number[];
      caption?: string;
    }
  | {
      kind: 'intervals';
      title: string;
      items: { id: number; start: number; end: number }[];
      current?: number;
      selected: number[];
      rejected: number[];
      caption?: string;
    }
  | {
      kind: 'sieve';
      title: string;
      limit: number;
      composite: boolean[];
      current?: number;
      marked?: number;
      complete: boolean;
      caption?: string;
    };
export interface ContestFrame {
  title: string;
  explanation: string;
  panels: ScenePanel[];
  metrics: { label: string; value: string | number }[];
  prediction?: AlgorithmFrame['prediction'];
  phase: string;
}
export interface ContestResult {
  frames: ContestFrame[];
  output: string;
  summary: string;
  result: DataValue;
}
export interface Recorder {
  frames: ContestFrame[];
  add: (frame: ContestFrame) => void;
}
export function recorder(): Recorder {
  const frames: ContestFrame[] = [];
  return {
    frames,
    add(frame) {
      if (frames.length >= 5000) throw new Error('演示步骤超过 5000，请缩小输入。');
      frames.push(structuredClone(frame));
    },
  };
}
export function requireKind<K extends ContestInput['kind']>(
  input: ContestInput,
  kind: K
): Extract<ContestInput, { kind: K }> {
  if (input.kind !== kind) throw new Error('输入与算法类型不匹配。');
  return input as Extract<ContestInput, { kind: K }>;
}

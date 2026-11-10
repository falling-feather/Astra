import { algorithmTopics } from './algorithms.ts';
import { algorithmIds, type AlgorithmId } from '../types.ts';
import { contestTopics } from './contest.ts';
import { contestIds, type ContestId } from '../contest/types.ts';
export type AlgorithmKey = AlgorithmId | ContestId;
export interface DirectoryEntry {
  id: AlgorithmKey;
  name: string;
  group: string;
  level: '入门' | '进阶' | '提高';
  overview: string;
  tags: string[];
}
export const directoryGroups = [
  { name: '搜索与回溯', icon: 'branch', description: '用栈、队列与状态恢复，探索可行的路径。' },
  { name: '图论', icon: 'layers', description: '从依赖关系到最短路与最低连接成本。' },
  { name: '动态规划', icon: 'array', description: '定义状态，找到转移，再还原最优方案。' },
  { name: '数据结构', icon: 'database', description: '让合并、修改与查询沿着真实结构发生。' },
  { name: '字符串', icon: 'code', description: '观察前缀、失配跳转与共享字符路径。' },
  { name: '数论', icon: 'function', description: '用整数规律缩小问题，处理大指数和预处理。' },
  { name: '基础方法', icon: 'spark', description: '前缀、排序与贪心选择，把重复工作变少。' },
  { name: '排序与查找', icon: 'search', description: '保留基础算法，逐步理解顺序与搜索边界。' },
] as const;
export const algorithmDirectory: DirectoryEntry[] = [
  ...contestIds.map((id) => ({
    id,
    name: contestTopics[id].name,
    group: contestTopics[id].group,
    level: contestTopics[id].level,
    overview: contestTopics[id].overview,
    tags: contestTopics[id].tags,
  })),
  ...algorithmIds.map((id) => ({
    id,
    name: algorithmTopics[id].name,
    group: '排序与查找',
    level: (id === 'merge' ? '进阶' : '入门') as DirectoryEntry['level'],
    overview: algorithmTopics[id].overview,
    tags: [algorithmTopics[id].group, algorithmTopics[id].family === 'search' ? '查找' : '排序'],
  })),
];
export function matchesAlgorithm(entry: DirectoryEntry, query: string) {
  const words = query.normalize('NFKC').toLowerCase().trim().split(/\s+/).filter(Boolean);
  const haystack = [entry.name, entry.id, entry.group, entry.overview, ...entry.tags]
    .join(' ')
    .normalize('NFKC')
    .toLowerCase();
  return words.every((word) => haystack.includes(word));
}

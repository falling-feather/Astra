import { recorder, requireKind, type ContestId, type ContestInput, type ContestResult } from './types.ts';
import { solveGraph, type GraphAlgorithm } from './graphs.ts';
import { solveKnapsack, solveLIS, solveBacktrack } from './dynamic.ts';
import { solvePrefix, solveIntervals, solveMath } from './methods.ts';
import { solveDSU, solveFenwick, solveSegment } from './structures.ts';
import { solveKMP, solveTrie } from './strings.ts';
export function solveContest(id: ContestId, input: ContestInput): ContestResult {
  const r = recorder();
  if (['dfs', 'bfs', 'dijkstra', 'topological', 'kruskal'].includes(id))
    return solveGraph(id as GraphAlgorithm, requireKind(input, 'graph'), r);
  if (id === 'knapsack') return solveKnapsack(requireKind(input, 'knapsack'), r);
  if (id === 'lis') return solveLIS(requireKind(input, 'array'), r);
  if (id === 'backtrack') return solveBacktrack(requireKind(input, 'array'), r);
  if (id === 'prefix-sum') return solvePrefix(requireKind(input, 'prefix'), r);
  if (id === 'interval-greedy') return solveIntervals(requireKind(input, 'interval'), r);
  if (['gcd', 'fast-power', 'sieve'].includes(id))
    return solveMath(id as 'gcd' | 'fast-power' | 'sieve', requireKind(input, 'math'), r);
  if (id === 'union-find') return solveDSU(requireKind(input, 'structure'), r);
  if (id === 'fenwick') return solveFenwick(requireKind(input, 'structure'), r);
  if (id === 'segment-tree') return solveSegment(requireKind(input, 'structure'), r);
  if (id === 'kmp') return solveKMP(requireKind(input, 'text'), r);
  return solveTrie(requireKind(input, 'trie'), r);
}

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseContestInput } from '../src/contest/input.ts';
import { solveContest } from '../src/contest/solve.ts';
import { toggleLink, cellFrames } from '../src/model/atlas.ts';

test('改边遵循图的方向，平行边每次只改动一条', () => {
  const raw = { n: '4', direction: 'undirected', edges: '0 1;1 2;1 2' };
  const graph = parseContestInput('dfs', raw);
  assert.equal(toggleLink(graph, 2, 1), '0 1\n1 2');
  assert.equal(
    toggleLink(parseContestInput('dfs', { ...raw, direction: 'directed' }), 2, 1),
    '0 1\n1 2\n1 2\n2 1'
  );
  assert.equal(graph.edges.length, 3);
});
test('背包的每个可计算单元都能跳回真实转移步骤', () => {
  const frames = solveContest(
    'knapsack',
    parseContestInput('knapsack', { capacity: '6', items: '2 3;3 6;4 8' })
  ).frames;
  const map = cellFrames(frames);
  assert.equal(map.size, 21);
  const cell = frames[map.get('3,6')].panels.find((p) => p.kind === 'matrix');
  assert.deepEqual(cell.active, [3, 6]);
  assert.equal(cell.values[3][6], 11);
});

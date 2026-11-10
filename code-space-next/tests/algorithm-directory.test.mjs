import { test } from 'node:test';
import assert from 'node:assert/strict';
import { algorithmDirectory, directoryGroups, matchesAlgorithm } from '../src/content/algorithm-directory.ts';
import { parseRoute } from '../src/model/navigation.ts';

test('all 24 distinct topics have a real, refreshable route in one taxonomy', () => {
  assert.equal(algorithmDirectory.length, 24);
  assert.equal(new Set(algorithmDirectory.map((t) => t.id)).size, 24);
  for (const topic of algorithmDirectory) {
    assert.ok(directoryGroups.some((group) => group.name === topic.group));
    assert.deepEqual(parseRoute(`#/algorithms/${topic.id}`), { page: 'algorithms', algorithm: topic.id });
  }
});
test('overview and unknown topics do not silently open bubble sort', () => {
  assert.deepEqual(parseRoute('#/algorithms'), { page: 'algorithm-index' });
  assert.deepEqual(parseRoute('#/algorithms/'), { page: 'algorithm-index' });
  assert.deepEqual(parseRoute('#/algorithms/not-a-topic'), {
    page: 'algorithm-index',
    missing: 'not-a-topic',
  });
});
test('directory search handles full-width English and intersects multiple keywords', () => {
  const find = (query) => algorithmDirectory.filter((t) => matchesAlgorithm(t, query)).map((t) => t.id);
  assert.deepEqual(find('ＤＦＳ'), ['dfs']);
  assert.deepEqual(find('bFs 队列'), ['bfs']);
  assert.ok(find('状态转移').includes('knapsack'));
  assert.deepEqual(find('DFS 队列'), []);
  assert.equal(find('  ').length, 24);
});
test('language course and program trace routes retain their original behavior', () => {
  assert.deepEqual(parseRoute('#/trace/javascript/functions'), {
    page: 'trace',
    language: 'javascript',
    lesson: 'functions',
  });
  assert.deepEqual(parseRoute('#/learn/python/output'), {
    page: 'learn',
    language: 'python',
    lesson: 'output',
  });
});
test('Java and C++ tracing URLs preserve their own language and example', () => {
  assert.deepEqual(parseRoute('#/trace/cpp/functions'), {
    page: 'trace',
    language: 'cpp',
    lesson: 'functions',
  });
  assert.deepEqual(parseRoute('#/trace/java/arrays'), { page: 'trace', language: 'java', lesson: 'arrays' });
});

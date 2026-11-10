import { test } from 'node:test';
import assert from 'node:assert/strict';
import { algorithmIds } from '../src/types.ts';
import { algorithmTopics } from '../src/content/algorithms.ts';
import { algorithmCode } from '../src/content/algorithm-code.ts';
import { createAlgorithm } from '../src/model/algorithms.ts';
import { trace } from './helpers/runtime.mjs';

test('每个主题的来源、学习内容与自测答案完整且对应注册目录', () => {
  assert.deepEqual(Object.keys(algorithmTopics).sort(), [...algorithmIds].sort());
  for (const topic of Object.values(algorithmTopics)) {
    assert.ok(new URL(topic.source.url).hostname === 'oi-wiki.org');
    assert.ok(topic.overview && topic.invariant && topic.pitfalls.length >= 2);
    assert.ok(topic.best && topic.average && topic.worst && topic.space);
    for (const quiz of topic.quiz) assert.ok(quiz.choices[quiz.answer] && quiz.explanation);
  }
});
for (const language of ['c', 'python', 'javascript'])
  for (const id of algorithmIds) {
    test(`${id} 的 ${language} 完整实现与可视化结果一致`, async () => {
      const values = id === 'binary' ? [1, 2, 5, 6, 8] : [5, 2, 8, 1, 6],
        target = 6;
      const result = await trace(language, algorithmCode(id, language, values, target), '', 2400);
      assert.equal(result.error, undefined);
      const last = createAlgorithm(id, values, target).at(-1);
      const expected =
        algorithmTopics[id].family === 'search'
          ? String(last.phase === 'found' ? last.active[0] : -1)
          : last.values.join(' ');
      assert.equal(result.stdout.trim(), expected);
    });
  }

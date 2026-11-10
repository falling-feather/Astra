import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as navigation from '../src/model/navigation.ts';
import { courseLanguages } from '../src/content/curriculum.ts';

test('助教工作台拥有可分享的独立地址', () => {
  assert.deepEqual(navigation.parseRoute('#/assistant'), { page: 'assistant' });
});

test('语言目录地址独立于任何一课', () => {
  for (const language of courseLanguages) {
    assert.equal(navigation.directoryUrl(language), `#/learn/${language}`);
    assert.deepEqual(navigation.parseRoute(navigation.directoryUrl(language)), { page: 'learn', language });
  }
});

test('返回目录可定位当前课，旧目录地址和单课地址仍各自打开对应页面', () => {
  const catalog = navigation.directoryUrl('c', 'pointers');
  assert.equal(catalog, '#/learn/c/pointers');
  assert.deepEqual(navigation.parseRoute(catalog), { page: 'learn', language: 'c', lesson: 'pointers' });
  assert.deepEqual(navigation.parseRoute(navigation.lessonUrl('c', 'pointers')), {
    page: 'lesson',
    language: 'c',
    lesson: 'pointers',
  });
  assert.deepEqual(navigation.parseRoute('#/learn/c/not-a-lesson'), {
    page: 'missing',
    language: 'c',
    lesson: 'not-a-lesson',
  });
});

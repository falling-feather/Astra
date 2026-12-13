import { test } from 'node:test';
import assert from 'node:assert/strict';
import { courseLanguages, orderedLessons, publishedTeachingPack } from '../src/content/curriculum.ts';
import { parseRoute } from '../src/model/navigation.ts';
import { drafts, draftKey } from '../src/state.ts';
import { courseProgram, traceURL, openDraft, controls } from '../starlight/program.ts';

test('三门课的目录、课例和练习使用可往返的追踪地址，草稿带源码、输入和文件且来源互相隔离', () => {
  for (const language of courseLanguages)
    for (const lesson of orderedLessons(language)) {
      for (const source of lesson.exercise ? ['sample', 'exercise'] : ['sample']) {
        const url = traceURL(language, lesson, source),
          route = parseRoute(url);
        assert.equal(route.page, 'trace');
        assert.equal(route.source ?? 'sample', source);
        const edited = openDraft(language, lesson, source);
        edited.code = 'student ' + source;
        edited.input = 'custom input';
        edited.files = { 'data.txt': 'custom' };
        const seed = courseProgram(route.language, lesson, route.source);
        assert.equal(drafts.get(draftKey(language, seed.lesson)), edited);
        assert.equal(edited.code, 'student ' + source);
        if (source === 'exercise') assert.equal(openDraft(language, lesson, 'sample').code, 'student sample');
      }
    }
  drafts.clear();
});
test('补充例子只允许本课已收录的编号，无效来源不会打开其他草稿', () => {
  const item = publishedTeachingPack.lessons.find((l) => l.examples.length);
  assert.ok(item);
  const lesson = orderedLessons(item.language).find((l) => l.id === item.lessonId);
  const source = 'teaching/' + item.examples[0].id;
  const route = parseRoute(traceURL(item.language, lesson, source));
  assert.equal(route.source, source);
  assert.equal(courseProgram(item.language, lesson, route.source).code, item.examples[0].code);
  assert.equal(parseRoute('#/trace/c/functions/teaching/missing').page, 'missing');
  assert.equal(parseRoute('#/trace/cpp/functions/exercise').page, 'missing');
});
test('交互图解切换参数并返回后保留手写版本', () => {
  const lesson = orderedLessons('c').find((l) => l.id === 'functions');
  const original = openDraft('c', lesson, 'sample');
  original.code = '// edit';
  controls.n = 7;
  assert.match(courseProgram('c', lesson).code, /n = 7;/);
  controls.n = 3;
  assert.equal(openDraft('c', lesson, 'sample').code, '// edit');
});

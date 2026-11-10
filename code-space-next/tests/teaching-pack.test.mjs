import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyTeachingPackToCourses,
  emptyTeachingPack,
  mergeTeachingPacks,
  parseTeachingPack,
} from '../src/model/teaching-pack.ts';
import { cCourse } from '../src/content/c-course.ts';
import { pythonCourse } from '../src/content/python-course.ts';
import { javaCourse } from '../src/content/java-course.ts';

const known = (language, id) =>
  ['c', 'python', 'java'].includes(language) && ['output', 'functions'].includes(id);
const lesson = (language = 'c', lessonId = 'output') => ({
  language,
  lessonId,
  sections: [{ title: '认识输出', body: '程序把结果交给屏幕。' }],
  examples: [
    {
      id: 'hello-1',
      title: '输出一句话',
      description: '观察一条输出语句。',
      code: '#include <stdio.h>\nint main(void) { puts("Hello"); }',
      input: '',
      expectedOutput: 'Hello\n',
    },
  ],
});
const pack = (...lessons) => ({ format: 'astra-teaching-pack', version: 1, lessons });

test('教学内容包可以在导出后完整重新导入', () => {
  const source = pack(lesson());
  const parsed = parseTeachingPack(JSON.parse(JSON.stringify(source)), known);
  assert.deepEqual(parsed, source);
});

test('拒绝不存在的课程、重复记录和不符合格式的程序', () => {
  assert.throws(() => parseTeachingPack(pack(lesson('c', 'missing')), known), /课程/);
  assert.throws(() => parseTeachingPack(pack(lesson(), lesson()), known), /重复/);
  const invalid = lesson();
  invalid.examples[0].code = ' ';
  assert.throws(() => parseTeachingPack(pack(invalid), known), /代码/);
  assert.throws(() => parseTeachingPack({ ...pack(), version: 2 }, known), /版本|格式/);
});

test('多份内容包可安全合入不同课程，相同课程冲突须明确替换', () => {
  const original = parseTeachingPack(pack(lesson()), known);
  const extra = parseTeachingPack(pack(lesson('python', 'functions')), known);
  const merged = mergeTeachingPacks(original, extra);
  assert.equal(merged.lessons.length, 2);
  assert.equal(original.lessons.length, 1);
  assert.deepEqual(mergeTeachingPacks(original, original), original);
  const changed = structuredClone(original);
  changed.lessons[0].sections[0].body = '另一份修改';
  assert.throws(() => mergeTeachingPacks(original, changed), /冲突/);
  assert.equal(mergeTeachingPacks(merged, changed, true).lessons[0].sections[0].body, '另一份修改');
  assert.equal(mergeTeachingPacks(emptyTeachingPack(), extra).lessons.length, 1);
});

test('已发布内容只替换指定课程正文，不改变原始课程和其他学习数据', () => {
  const source = { c: cCourse, python: pythonCourse, java: javaCourse };
  const original = source.c.lessons.find((item) => item.id === 'output');
  const published = applyTeachingPackToCourses(source, parseTeachingPack(pack(lesson()), known));
  const updated = published.c.lessons.find((item) => item.id === 'output');
  assert.deepEqual(updated.sections, [{ title: '认识输出', body: '程序把结果交给屏幕。' }]);
  assert.notDeepEqual(original.sections, updated.sections);
  assert.equal(updated.code, original.code);
  assert.equal(updated.exercise, original.exercise);
  assert.equal(published.python.lessons[0], source.python.lessons[0]);
});

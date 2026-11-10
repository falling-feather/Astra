import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  courses,
  getCourse,
  getLesson,
  getChapter,
  relatedLessons,
  orderedLessons,
} from '../src/content/curriculum.ts';

test('三门语言有独立的大学编程课程，所有单元均可按章节访问', () => {
  for (const course of Object.values(courses)) {
    assert.ok(course.lessons.length >= 35, course.language);
    const ids = course.lessons.map((l) => l.id);
    assert.equal(new Set(ids).size, ids.length);
    assert.deepEqual(course.chapters.flatMap((c) => c.lessons).sort(), [...ids].sort());
    for (const lesson of course.lessons) {
      assert.equal(getLesson(course.language, lesson.id), lesson);
      assert.ok(getChapter(course.language, lesson.id).lessons.includes(lesson.id));
      for (const id of lesson.prerequisites) assert.ok(ids.includes(id), `${lesson.id} 的前置 ${id}`);
      assert.ok(lesson.sections.length >= 2, lesson.id);
      assert.ok(
        lesson.sections.every((s) => s.body.length >= 45),
        lesson.id
      );
      assert.ok(lesson.pitfalls.length && lesson.observe.length && lesson.objectives.length, lesson.id);
      assert.ok(lesson.code.trim() && typeof lesson.expectedOutput === 'string', lesson.id);
      assert.ok(lesson.quiz.length >= 2, lesson.id);
      for (const q of lesson.quiz) {
        assert.ok(q.options.length >= 3 && q.answer >= 0 && q.answer < q.options.length, lesson.id);
        assert.ok(q.explanation.length >= 20, lesson.id);
      }
      if (lesson.exercise) {
        assert.ok(lesson.exercise.cases.length >= 3, lesson.id);
        assert.ok(lesson.exercise.starter !== lesson.exercise.solution, lesson.id);
        assert.ok(lesson.exercise.hints.length >= 2, lesson.id);
      }
    }
    assert.ok(course.lessons.filter((l) => l.exercise).length >= 10, course.language);
  }
});

test('C 的指针生命周期、Python 对象模型、Java 面向对象均是连续课程', () => {
  const required = {
    c: [
      'pointers',
      'pointer-parameters',
      'pointer-arithmetic',
      'dynamic-memory',
      'structs',
      'linked-list',
      'function-pointers',
      'files',
    ],
    python: [
      'classes',
      'instance-class',
      'inheritance',
      'composition',
      'dataclasses',
      'generators',
      'exceptions',
      'modules',
    ],
    java: [
      'classes',
      'constructors',
      'encapsulation',
      'inheritance',
      'polymorphism',
      'interfaces',
      'generics',
      'exceptions',
    ],
  };
  for (const [language, ids] of Object.entries(required))
    for (const id of ids) {
      assert.ok(
        getCourse(language).lessons.some((l) => l.id === id),
        `${language}/${id}`
      );
    }
  assert.equal(getLesson('c', 'pointers').view, 'memory');
  assert.equal(getLesson('python', 'classes').view, 'memory');
  assert.equal(getLesson('java', 'classes').view, 'memory');
});

test('跨语言对照按已存在的语义关联，不把不存在的单元悄悄指向第一课', () => {
  const related = relatedLessons('c', 'pointers');
  assert.ok(related.some((r) => r.language === 'python' && r.lesson.id === 'alias-copy'));
  assert.equal(getLesson('python', 'not-a-course'), undefined);
  assert.equal(getLesson('c', 'classes'), undefined);
});

test('学习路径中的前置知识都位于当前单元之前，不让初学者循环跳转', () => {
  for (const course of Object.values(courses)) {
    const ordered = orderedLessons(course.language),
      rank = new Map(ordered.map((lesson, i) => [lesson.id, i]));
    for (const lesson of ordered)
      for (const prerequisite of lesson.prerequisites)
        assert.ok(
          rank.get(prerequisite) < rank.get(lesson.id),
          `${course.language}/${lesson.id} 的 ${prerequisite} 尚未讲解`
        );
  }
});

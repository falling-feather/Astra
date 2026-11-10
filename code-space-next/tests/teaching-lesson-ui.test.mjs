import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

test('已合入的补充例子可从课文进入运行区并返回原示例', async () => {
  const window = new Window({ url: 'https://example.test/study/#/lesson/c/output' });
  const globals = [
    'window',
    'document',
    'navigator',
    'HTMLElement',
    'HTMLButtonElement',
    'HTMLTextAreaElement',
    'HTMLInputElement',
    'Element',
    'Node',
    'MutationObserver',
    'ResizeObserver',
    'getComputedStyle',
    'requestAnimationFrame',
    'cancelAnimationFrame',
    'localStorage',
  ];
  const previous = new Map(globals.map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  let fixture;
  try {
    for (const key of globals) {
      const value =
        key === 'window'
          ? window
          : typeof window[key] === 'function' &&
              ['getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame'].includes(key)
            ? window[key].bind(window)
            : window[key];
      Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
    }
    const curriculum = await import('../src/content/curriculum.ts');
    fixture = {
      language: 'c',
      lessonId: 'output',
      sections: [{ title: '输出', body: '显示结果。' }],
      examples: [
        {
          id: 'teacher-demo',
          title: '演示例子',
          description: '观察输出。',
          code: '#include <stdio.h>\nint main(void) { puts("Hello"); }',
          input: '',
          expectedOutput: 'Hello\n',
        },
      ],
    };
    curriculum.publishedTeachingPack.lessons.push(fixture);
    const { mountLesson } = await import('../src/views/lesson.ts');
    const root = window.document.createElement('main');
    window.document.body.append(root);
    const dispose = mountLesson(root, 'c', 'output');
    const open = root.querySelector('[data-teaching-example="0"]');
    assert.ok(open);
    assert.match(root.querySelector('.supplemental-examples').textContent, /演示例子/);
    open.click();
    assert.equal(root.querySelector('#panel-observe').hidden, false);
    assert.equal(root.querySelector('.lesson-workspace').hidden, true);
    assert.equal(root.querySelector('.supplemental-active').hidden, false);
    assert.equal(root.querySelector('.supplemental-active h2').textContent, '演示例子');
    assert.equal(root.querySelector('.supplemental-active .expected-output pre').textContent, 'Hello\n');
    root.querySelector('[data-close-teaching-example]').click();
    assert.equal(root.querySelector('.lesson-workspace').hidden, false);
    assert.equal(root.querySelector('.supplemental-active').hidden, true);
    dispose();
    curriculum.publishedTeachingPack.lessons.pop();
    fixture = undefined;
  } finally {
    if (fixture) {
      const { publishedTeachingPack } = await import('../src/content/curriculum.ts');
      const index = publishedTeachingPack.lessons.indexOf(fixture);
      if (index >= 0) publishedTeachingPack.lessons.splice(index, 1);
    }
    await window.happyDOM.close();
    for (const key of globals) {
      const descriptor = previous.get(key);
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }
});

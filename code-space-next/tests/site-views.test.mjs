import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
import { courseLanguages, orderedLessons } from '../src/content/curriculum.ts';
import { algorithmDirectory } from '../src/content/algorithm-directory.ts';
import { isContestId } from '../src/contest/types.ts';

async function withPage(show) {
  const w = new Window({ url: 'https://example.test/study/#/' });
  const keys = [
    'window',
    'document',
    'navigator',
    'HTMLElement',
    'HTMLDialogElement',
    'HTMLButtonElement',
    'HTMLTextAreaElement',
    'HTMLInputElement',
    'HTMLSelectElement',
    'HTMLFieldSetElement',
    'Element',
    'Node',
    'MutationObserver',
    'ResizeObserver',
    'localStorage',
    'location',
  ];
  const bound = ['requestAnimationFrame', 'cancelAnimationFrame', 'getComputedStyle', 'matchMedia'];
  const saved = new Map(
    [...keys, ...bound].map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)])
  );
  try {
    for (const key of saved.keys()) {
      const value = key === 'window' ? w : bound.includes(key) ? w[key].bind(w) : w[key];
      Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
    }
    const root = w.document.createElement('main');
    w.document.body.append(root);
    await show(root);
  } finally {
    await w.happyDOM.close();
    for (const [key, descriptor] of saved) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }
}

test('每课的正文完整呈现，章节锚点及课例、练习入口均可定位', async () => {
  await withPage(async (root) => {
    const { mountLesson } = await import('../src/views/lesson.ts');
    for (const language of courseLanguages)
      for (const lesson of orderedLessons(language)) {
        const dispose = mountLesson(root, language, lesson.id);
        try {
          for (const item of root.querySelectorAll('[data-part]'))
            assert.ok(root.querySelector('#' + item.dataset.part));
          const paragraphs = root.querySelectorAll('section.reading');
          assert.equal(paragraphs.length, lesson.sections.length);
          const normalize = (text) => text.replace(/\s+/g, '');
          lesson.sections.forEach((section, i) =>
            assert.equal(
              normalize([...paragraphs[i].querySelectorAll('p')].map((p) => p.textContent).join('')),
              normalize(section.body),
              language + '/' + lesson.id
            )
          );
          const base = `#/trace/${language}/${lesson.id}`;
          assert.equal(root.querySelector('.sample-link').hash, base);
          if (lesson.exercise)
            assert.equal(root.querySelector('#panel-exercise [data-run-trace]').hash, base + '/exercise');
        } finally {
          dispose();
          root.replaceChildren();
        }
      }
  });
});

test('所有算法都能加载和单步前进，预测排序时先隐藏移动预览、作答后才揭示', async () => {
  await withPage(async (root) => {
    const { mountAlgorithms } = await import('../src/views/algorithms.ts');
    const { mountContest } = await import('../src/views/contest.ts');
    for (const topic of algorithmDirectory) {
      const contest = isContestId(topic.id);
      const dispose = (contest ? mountContest : mountAlgorithms)(root, topic.id);
      try {
        const seek = root.querySelector('[aria-label="算法步骤"]');
        const current = Number(seek.value);
        root.querySelector(contest ? '[data-contest-action="next"]' : '[data-action="next"]').click();
        assert.equal(Number(seek.value), current + 1, topic.id);
        if (topic.id === 'bubble') {
          root.querySelector('[data-algo-tab="exercise"]').click();
          assert.equal(root.querySelector('.preview-array'), null);
          root.querySelector('[data-predict="swap"]').click();
          assert.ok(root.querySelector('.preview-array'));
        }
      } finally {
        dispose();
        root.replaceChildren();
      }
    }
  });
});

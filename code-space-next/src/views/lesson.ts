import {
  getLesson,
  getChapter,
  orderedLessons,
  relatedLessons,
  getPublishedTeachingLesson,
  languageNames,
  type LessonId,
  type CourseLanguage,
} from '../content/curriculum.ts';

import { directoryToggle, mountDirectoryDrawer } from '../ui/directory-drawer.ts';
import { mountCourseDirectory } from '../ui/course-directory.ts';
import { icon, esc } from '../ui/icons.ts';
import { mountExecution } from '../ui/execution.ts';
import { mountQuiz } from '../ui/quiz.ts';
import { mountExercise } from '../ui/exercise.ts';
import { CodeEditor } from '../ui/editor.ts';
import {
  readProgress,
  saveProgress,
  lessonUrl,
  directoryUrl,
  type TraceOrigin,
} from '../model/navigation.ts';
import { toast } from '../state.ts';

import { controls, courseProgram, traceURL } from '../../starlight/program.ts';
import { diagram, flight } from '../../starlight/figure.ts';
import { pad } from '../../starlight/common.ts';
import { lessonText } from '../ui/lesson-text.ts';
export function mountLesson(
  root: HTMLElement,
  language: CourseLanguage,
  id: LessonId,
  returning?: TraceOrigin
) {
  const lesson = getLesson(language, id)!,
    chapter = getChapter(language, id)!;
  const progress = readProgress(),
    key = `${language}:${id}`;
  progress.last = { language, lesson: id };
  saveProgress(progress);
  const ordered = orderedLessons(language),
    index = ordered.indexOf(lesson),
    previous = ordered[index - 1],
    next = ordered[index + 1],
    related = relatedLessons(language, id);
  const special = language === 'c' && id === 'functions';
  const supplements = getPublishedTeachingLesson(language, id)?.examples || [];
  const sampleURL = traceURL(language, lesson);
  const segments = lesson.sections.map((section, i) => ({ id: 'reading-' + i, title: section.title }));
  const outline = [
    ...segments.slice(0, 1),
    { id: 'panel-observe', title: '运行与观察' },
    ...segments.slice(1),
    { id: 'panel-quiz', title: '理解检查' },
    { id: 'panel-exercise', title: lesson.exercise ? '编程练习' : '动手试试' },
  ];
  const section = (i: number) => `<section class="reading" id="reading-${i}">
    <h2><span>${pad(i + 1)}</span>${esc(lesson.sections[i].title)}</h2>${lessonText(lesson.sections[i].body)}</section>`;
  root.innerHTML = `<div class="page chapter-page">
  <div class="row spread lesson-head"><a class="plain" href="${directoryUrl(language, id)}">${icon('back')} 返回${languageNames[language]}目录</a>
  <div class="row lesson-tools">${related.length ? '<button class="plain" data-lesson-action="comparison">语言对照</button>' : ''}${directoryToggle('快速跳课')}<span class="subtle">${pad(index + 1)} / ${ordered.length}　·　${lesson.minutes} 分钟</span></div></div>
  <div class="reader-grid">
  <nav class="outline-index" aria-label="本课目录"><div class="mini">本课目录</div>
    ${outline.map((entry) => `<button data-part="${entry.id}">${esc(entry.title)}</button>`).join('')}
    <a class="line-link" id="side-trace" href="${sampleURL}">${icon('play')} 打开程序追踪</a>
    <div class="lesson-progress-badges"></div>
  </nav>
  <article class="reader"><div class="overline">LESSON　${pad(index + 1)}　✦　${esc(chapter.title)}</div>
  <h1>${esc(lesson.title)}</h1>
  <p class="lead">${esc(lesson.summary)}</p>
  <details class="reading-prep"><summary>学习目标与预备知识</summary>
  <ul>${lesson.objectives.map((o) => `<li>${esc(o)}</li>`).join('')}</ul>
  <p>建议先学　${lesson.prerequisites.map((p) => `<a class="line-link" href="${lessonUrl(language, p)}">${esc(getLesson(language, p)!.short)}</a>`).join('　') || '无需编程基础'}</p></details>
  ${special ? diagram() : ''}
  ${section(0)}
  <section id="panel-observe">
    <div class="row spread lesson-run-heading"><h3>运行与观察</h3><a data-run-trace class="line-link sample-link" href="${sampleURL}">逐步运行 ${icon('arrow')}</a></div>
    <div class="lesson-workspace"></div>
    <section class="supplemental-active" hidden><div class="row spread"><h2></h2>
    <button class="plain" data-close-teaching-example>返回本课原示例</button></div><p></p><div class="supplemental-workspace"></div>
    <details class="expected-output"><summary>查看例子的预期输出</summary><pre></pre></details></section>
    <blockquote>${lesson.observe.map((t) => `<p>${esc(t)}</p>`).join('')}
    <label>先写下你的预测<textarea class="prediction-input" rows="2" placeholder="运行后，可以回来看自己的判断" maxlength="600"></textarea></label></blockquote>
    <details class="expected-output original-output"><summary>核对原课例的预期输出</summary><pre>${esc(lesson.expectedOutput || '（没有标准输出）')}</pre><p>这里只对应原始代码、输入和虚拟文件。</p></details>
  </section>
  ${segments
    .slice(1)
    .map((_, i) => section(i + 1))
    .join('')}
  ${
    supplements.length
      ? `<section class="supplemental-examples"><h3>助教补充例子</h3>${supplements
          .map(
            (item, i) => `<details class="supplemental-example"><summary>${esc(item.title)}</summary>
    <div class="supplemental-example-content"><p>${esc(item.description)}</p><pre><code>${esc(item.code)}</code></pre><button class="button quiet small" data-teaching-example="${i}">${icon('play')} 打开并追踪</button></div></details>`
          )
          .join('')}</section>`
      : ''
  }
  <div class="field-notes"><h3>容易混淆的地方</h3><ul>${lesson.pitfalls.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
  ${lesson.exercise ? `<h3>换个条件，试一试</h3><p>${esc(lesson.experiment)}</p>` : ''}
  <div class="row">${lesson.references.map((ref) => `<a class="line-link" href="${esc(ref.url)}" target="_blank" rel="noopener noreferrer">${esc(ref.title)} ${icon('arrow')}</a>`).join('')}</div></div>
  <section class="reader-stage" id="panel-quiz"></section>
  <section class="reader-stage" id="panel-exercise">${lesson.exercise ? '' : `<h2>动手试试</h2><p>${esc(lesson.experiment)}</p><button class="line-link" data-part="panel-observe">回到示例修改代码 ${icon('arrow')}</button>`}</section>
  <footer class="lesson-footer"><button class="button quiet mark-understood" data-lesson-action="mark"></button><nav aria-label="相邻课程">
    ${previous ? `<a class="plain" href="${lessonUrl(language, previous.id)}">${icon('back')} 上一课</a>` : ''}
    ${next ? `<a class="line-link" href="${lessonUrl(language, next.id)}">下一课 · ${esc(next.short)} ${icon('arrow')}</a>` : '<a class="line-link" href="#/algorithms">探索算法 →</a>'}
  </nav></footer></article></div>
  <dialog class="comparison-drawer" aria-label="相近主题的语言对照"></dialog></div>`;
  const $ = <T extends HTMLElement = HTMLElement>(q: string) => root.querySelector<T>(q)!;
  const disposeDirectory = mountDirectoryDrawer(root, languageNames[language] + ' 快速跳课', (panel) =>
    mountCourseDirectory(panel, language, id)
  );
  const drawer = $<HTMLDialogElement>('.comparison-drawer');
  let example: ReturnType<typeof mountExecution>, supplement: ReturnType<typeof mountExecution> | undefined;
  let comparison: CodeEditor | undefined;
  const prediction = $<HTMLTextAreaElement>('.prediction-input');
  const mark = $<HTMLButtonElement>('.mark-understood');
  function paintSummary() {
    const p = readProgress(),
      checks = p.checks[key],
      marked = p.completed.includes(key);
    mark.setAttribute('aria-pressed', String(marked));
    mark.innerHTML = icon('check') + (marked ? '已标记理解' : '我已理解这一课');
    $('.lesson-progress-badges').innerHTML =
      `<span>自评　${marked ? '已理解' : '未标记'}</span><span>理解检查　${checks?.quiz?.correct ?? '–'} / ${lesson.quiz.length}</span>${lesson.exercise ? `<span>练习自测　${checks?.practice?.passed ?? '–'} / ${lesson.exercise.cases.length}</span>` : ''}`;
  }
  const activeProgram = (source: TraceOrigin) => {
    const href = traceURL(language, lesson, source);
    $<HTMLAnchorElement>('#side-trace').href = href;
    const header = document.querySelector<HTMLAnchorElement>('.mast [data-trace]');
    if (header) header.href = href;
  };
  let visibleSource: TraceOrigin = 'sample';
  function showSupplement(i?: number) {
    if (supplement) {
      supplement.dispose();
      $('.supplemental-workspace').replaceChildren();
      supplement = undefined;
    }
    const item = i === undefined ? undefined : supplements[i];
    $('.lesson-workspace').hidden = !!item;
    $('.supplemental-active').hidden = !item;
    $('.original-output').hidden = !!item;
    $('.prediction-input').closest('blockquote')!.hidden = !!item;
    const source: TraceOrigin = item ? `teaching/${item.id}` : 'sample';
    visibleSource = source;
    activeProgram(source);
    $<HTMLAnchorElement>('.sample-link').href = traceURL(language, lesson, source);
    if (!item) return;
    $('.supplemental-active h2').textContent = item.title;
    $('.supplemental-active p').textContent = item.description;
    $('.supplemental-active pre').textContent = item.expectedOutput || '（没有标准输出）';
    supplement = mountExecution($('.supplemental-workspace'), courseProgram(language, lesson, source));
  }
  function prepareExample() {
    example?.dispose();
    const seed = courseProgram(language, lesson);
    const sync = () => {
      if (special) $('#illustration-note').hidden = example.draft.code === seed.code;
    };
    example = mountExecution($('.lesson-workspace'), { ...seed, onDraftChange: sync });
    prediction.value = example.draft.prediction;
    if (special) {
      const { n, increment } = controls,
        result = 2 * (n + Number(increment));
      $('.lead').textContent = `把 ${n} 交给一个函数，拿回来的是 ${result}。那么，原来的 ${n} 还在吗？`;
      $('#number').textContent = String(n);
      $('#response').textContent = `n = ${n}　 result = ${result}`;
      $<HTMLButtonElement>('#less').disabled = n <= -9;
      $<HTMLButtonElement>('#more').disabled = n >= 12;
      $('#flight').innerHTML = flight();
      sync();
    }
    showSupplement();
  }
  prepareExample();
  prediction.oninput = () => {
    example.draft.prediction = prediction.value;
  };
  if (special) {
    $('#less').onclick = () => {
      controls.n--;
      prepareExample();
    };
    $('#more').onclick = () => {
      controls.n++;
      prepareExample();
    };
    $('#plusOne').onchange = () => {
      controls.increment = $<HTMLInputElement>('#plusOne').checked;
      prepareExample();
    };
  }
  const disposeQuiz = mountQuiz($('#panel-quiz'), language, lesson, paintSummary);
  const disposeExercise = lesson.exercise
    ? mountExercise($('#panel-exercise'), language, lesson, paintSummary)
    : undefined;
  paintSummary();
  if (returning?.startsWith('teaching/'))
    showSupplement(supplements.findIndex((s) => 'teaching/' + s.id === returning));
  else if (returning === 'exercise') activeProgram('exercise');
  function focus(e: Event) {
    const t = e.target as Element;
    if (t.closest('#panel-exercise')) activeProgram('exercise');
    else if (t.closest('#panel-observe')) activeProgram(visibleSource);
  }
  let comparisonLanguage = related[0]?.language;
  function paintComparison() {
    const item = related.find((item) => item.language === comparisonLanguage);
    if (!item) return;
    comparison?.destroy();
    drawer.innerHTML = `<div class="comparison-header"><span class="eyebrow">ANOTHER LANGUAGE, ANOTHER MODEL</span><button class="icon-button button small" data-lesson-action="close-comparison" aria-label="关闭语言对照">${icon('close')}</button><h2>语言对照</h2></div><div class="comparison-language-tabs">${related.map((r) => `<button class="${r.language === comparisonLanguage ? 'selected' : ''}" data-comparison="${r.language}" aria-pressed="${r.language === comparisonLanguage}">${languageNames[r.language]}</button>`).join('')}</div><div class="comparison-explanation"><span class="eyebrow gold">${languageNames[item.language]} · ${esc(item.lesson.title)}</span><p>${esc(item.lesson.summary)}</p><p>${esc(item.lesson.sections[0].body)}</p></div><div class="comparison-code"></div><a class="button quiet" href="${lessonUrl(item.language, item.lesson.id)}">阅读完整对应课程${icon('arrow')}</a><div class="comparison-footnote">相近主题可比较，不代表语言机制完全等价；示例耗时不能用于推断语言整体性能。</div>`;
    comparison = new CodeEditor(
      drawer.querySelector<HTMLElement>('.comparison-code')!,
      item.language,
      item.lesson.code,
      { readonly: true, label: `${languageNames[item.language]} 对照示例` }
    );
  }
  const items = Array.from(root.querySelectorAll<HTMLButtonElement>('.outline-index [data-part]'));
  const points = items.map((b) => $('#' + b.dataset.part));
  const update = () => {
    const at = points.reduce(
      (n, el, i) => (el.getBoundingClientRect().top < window.innerHeight * 0.35 ? i : n),
      0
    );
    items.forEach((b, i) => b.classList.toggle('active', i === at));
  };
  update();
  function click(e: Event) {
    const b = (e.target as Element).closest<HTMLButtonElement>('button');
    if (!b) return;
    const data = b.dataset;
    if (data.teachingExample !== undefined || data.closeTeachingExample !== undefined) {
      showSupplement(data.teachingExample === undefined ? undefined : Number(data.teachingExample));
      $('#panel-observe').scrollIntoView({ block: 'start' });
    } else if (data.part) {
      $('#' + data.part).scrollIntoView({ block: 'start' });
    } else if (data.lessonAction === 'comparison') {
      paintComparison();
      drawer.showModal();
    } else if (data.comparison) {
      comparisonLanguage = data.comparison as CourseLanguage;
      paintComparison();
    } else if (data.lessonAction === 'close-comparison') drawer.close();
    else if (data.lessonAction === 'mark') {
      const p = readProgress();
      p.completed = p.completed.includes(key) ? p.completed.filter((k) => k !== key) : [...p.completed, key];
      if (!saveProgress(p)) toast('浏览器未能保存个人标记。');
      paintSummary();
    }
  }
  drawer.onclose = () => {
    comparison?.destroy();
    comparison = undefined;
  };
  root.addEventListener('click', click);
  root.addEventListener('focusin', focus);
  root.addEventListener('pointerdown', focus);
  window.addEventListener('scroll', update, { passive: true });
  return () => {
    example.dispose();
    supplement?.dispose();
    disposeQuiz();
    disposeExercise?.();
    comparison?.destroy();
    comparison = undefined;
    disposeDirectory();
    root.removeEventListener('click', click);
    root.removeEventListener('focusin', focus);
    root.removeEventListener('pointerdown', focus);
    window.removeEventListener('scroll', update);
  };
}

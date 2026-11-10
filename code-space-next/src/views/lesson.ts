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
import { breadcrumb } from './shared.ts';
import { directoryToggle, mountDirectoryDrawer } from '../ui/directory-drawer.ts';
import { mountCourseDirectory } from '../ui/course-directory.ts';
import { icon, esc } from '../ui/icons.ts';
import { mountExecution } from '../ui/execution.ts';
import { mountQuiz } from '../ui/quiz.ts';
import { mountExercise } from '../ui/exercise.ts';
import { CodeEditor } from '../ui/editor.ts';
import { readProgress, saveProgress, lessonUrl, directoryUrl } from '../model/navigation.ts';
import { toast } from '../state.ts';

export function mountLesson(root: HTMLElement, language: CourseLanguage, id: LessonId) {
  const lesson = getLesson(language, id)!,
    chapter = getChapter(language, id)!;
  const progress = readProgress(),
    key = `${language}:${id}`;
  progress.last = { language, lesson: id };
  saveProgress(progress);
  const ordered = orderedLessons(language),
    index = ordered.findIndex((l) => l.id === id),
    previous = ordered[index - 1],
    next = ordered[index + 1];
  const related = relatedLessons(language, id);
  const tabs = [
    ['understand', '理解概念'],
    ['observe', '运行与观察'],
    ['quiz', '理解检查'],
    ['exercise', lesson.exercise ? '编程练习' : '迁移任务'],
  ];
  root.innerHTML = `<div class="lesson-shell college-lesson page-enter"><section class="lesson-page"><div class="lesson-heading"><div class="content-navigation-row">${breadcrumb([languageNames[language], chapter.title])}<a class="button quiet small" href="${directoryUrl(language, id)}">${icon('back')}返回课程目录</a></div><div class="lesson-title-row"><div><span class="eyebrow ${language}">第 ${index + 1} / ${ordered.length} 课 · 建议 ${lesson.minutes} 分钟</span><h1>${esc(lesson.title)}</h1><p>${esc(lesson.summary)}</p></div>${related.length ? `<button class="button quiet compare-open" data-lesson-action="comparison" aria-expanded="false">${icon('compare')}语言对照</button>` : ''}</div><div class="lesson-progress-badges"></div><div class="lesson-prerequisites">${icon('layers')}建议先学：${lesson.prerequisites.length ? lesson.prerequisites.map((p) => `<a href="${lessonUrl(language, p)}">${esc(getLesson(language, p)!.short)}</a>`).join('<span> / </span>') : '无需编程基础'}</div></div><div class="lesson-studybar"><div class="lesson-tabs college-tabs" role="tablist" aria-label="本课学习阶段">${tabs.map(([tab, title], i) => `<button role="tab" id="tab-${tab}" aria-controls="panel-${tab}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}" class="${i === 0 ? 'selected' : ''}" data-lesson-tab="${tab}"><small>${String(i + 1).padStart(2, '0')}</small><span>${title}</span></button>`).join('')}</div><div class="lesson-study-tools">${directoryToggle('快速跳课')}<a class="button quiet small" href="${lessonUrl(language, id, 'trace')}">完整追踪工作台${icon('expand')}</a></div></div><section class="lesson-panel lesson-reading" id="panel-understand" role="tabpanel" aria-labelledby="tab-understand"><div class="reading-grid"><article class="lesson-article"><div class="lesson-objectives"><span class="eyebrow gold">这一课，建立哪些理解</span><ul>${lesson.objectives.map((o) => `<li>${icon('check')}${esc(o)}</li>`).join('')}</ul></div>${lesson.sections.map((section, i) => `<section class="lesson-section"><span class="section-index">${String(i + 1).padStart(2, '0')}</span><div><h2>${esc(section.title)}</h2><p>${esc(section.body)}</p></div></section>`).join('')}<details class="lesson-code-preview"><summary>${icon('code')}展开本课可运行示例</summary><div class="preview-editor"></div></details><div class="lesson-pitfalls"><h3>${icon('info')}容易混淆的地方</h3><ul>${lesson.pitfalls.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></div><div class="reading-next"><div><b>现在，亲眼观察它怎样发生。</b><p>沿真实执行逐步回放，解释每一次状态变化。</p></div><button class="button gold-button" data-goto="observe">运行本课示例${icon('arrow')}</button></div></article><aside class="reading-guide"><span class="eyebrow">学习节奏</span><ol><li><b>读懂模型</b><span>分清名称、类型、状态与约束</span></li><li><b>运行与观察</b><span>跟随当前语句，解释真实变化</span></li><li><b>检查理解</b><span>回答概念题，阅读逐题解释</span></li><li><b>${lesson.exercise ? '独立完成练习' : '迁移到新情形'}</b><span>${lesson.exercise ? '用多组输入检验自己的程序' : '改变条件，验证你的推断'}</span></li></ol><div class="reading-observe"><h3>带着问题去观察</h3>${lesson.observe.map((task, i) => `<p><span>${i + 1}</span>${esc(task)}</p>`).join('')}</div><div class="lesson-references"><h3>继续阅读 · 官方资料</h3>${lesson.references.map((ref) => `<a href="${esc(ref.url)}" target="_blank" rel="noopener noreferrer">${esc(ref.title)}${icon('arrow')}</a>`).join('')}<small>本页为独立编写的教学讲解，链接用于核对语言规则与继续学习。</small></div></aside></div></section><section class="lesson-panel" id="panel-observe" role="tabpanel" aria-labelledby="tab-observe" hidden><div class="observation-brief"><div><span class="eyebrow gold">OBSERVE THE ACTUAL STATE</span><h2>先预测，再用执行验证。</h2><ol>${lesson.observe.map((o) => `<li>${esc(o)}</li>`).join('')}</ol></div><label>你的输出或状态预测<textarea class="prediction-input" rows="2" placeholder="先用自己的话描述预期，再运行核对" maxlength="600"></textarea></label></div><div class="lesson-workspace"></div><div class="lesson-experiment"><span>${icon('info')}改变一个条件，再观察</span><p>${esc(lesson.experiment)}</p><button class="text-action" data-goto="quiz">检查我的理解${icon('arrow')}</button></div><details class="expected-output"><summary>核对未修改示例的预期输出</summary><pre>${esc(lesson.expectedOutput || '（无标准输出）')}</pre><p>预期仅对应本课初始源码、输入和虚拟文件。修改后请重新推导。</p></details></section><section class="lesson-panel" id="panel-quiz" role="tabpanel" aria-labelledby="tab-quiz" hidden></section><section class="lesson-panel" id="panel-exercise" role="tabpanel" aria-labelledby="tab-exercise" hidden>${lesson.exercise ? '' : `<div class="study-panel-heading"><span class="eyebrow gold">TRANSFER YOUR UNDERSTANDING</span><h2>把同一个模型，用在新的条件里。</h2><p>${esc(lesson.experiment)}</p></div><div class="transfer-task"><h3>完成这次小实验</h3><ol><li>在“运行与观察”中修改示例，只改变一个因素。</li><li>运行前写下预测，指出哪些状态应改变、哪些应保持。</li><li>用时间轴核对首次变化，解释结果与原预测的差异。</li></ol><button class="button gold-button" data-goto="observe">回到示例开始实验${icon('arrow')}</button><p>本课不设独立自动检查题。${next ? `后续可继续 <a href="${lessonUrl(language, next.id)}">${esc(next.short)}</a>。` : ''}</p></div>`}</section><div class="lesson-footer"><button class="button quiet mark-understood" data-lesson-action="mark" aria-pressed="${progress.completed.includes(key)}">${icon('check')}${progress.completed.includes(key) ? '已标记理解' : '我已理解这一课'}</button><span>个人自评，与检查结果分别保存。</span><nav aria-label="相邻课程">${previous ? `<a class="button quiet" href="${lessonUrl(language, previous.id)}">${icon('back')}上一课</a>` : ''}${next ? `<a class="button quiet" href="${lessonUrl(language, next.id)}">下一课 · ${esc(next.short)}${icon('arrow')}</a>` : '<a class="button quiet" href="#/algorithms">继续探索算法 →</a>'}</nav></div></section><aside class="comparison-drawer" hidden aria-label="相近主题的语言对照"></aside></div>`;
  const disposeDirectory = mountDirectoryDrawer(root, `${languageNames[language]} 快速跳课`, (panel) =>
    mountCourseDirectory(panel, language, id, 'drawer')
  );
  const shell = root.querySelector<HTMLElement>('.lesson-shell')!,
    drawer = root.querySelector<HTMLElement>('.comparison-drawer')!;
  let currentTab = 'understand',
    drawerOpen = false,
    example: ReturnType<typeof mountExecution> | undefined,
    disposeQuiz: (() => void) | undefined,
    disposeExercise: (() => void) | undefined,
    preview: CodeEditor | undefined,
    comparison: CodeEditor | undefined;
  const prediction = root.querySelector<HTMLTextAreaElement>('.prediction-input')!;
  const supplements = getPublishedTeachingLesson(language, id)?.examples || [];
  let supplement: ReturnType<typeof mountExecution> | undefined;
  if (supplements.length) {
    root
      .querySelector('.reading-next')!
      .insertAdjacentHTML(
        'beforebegin',
        `<section class="supplemental-examples"><h3>助教补充例子</h3>${supplements.map((item, index) => `<details class="supplemental-example"><summary>${esc(item.title)}</summary><div class="supplemental-example-content"><p>${esc(item.description)}</p><pre><code>${esc(item.code)}</code></pre><button class="button quiet small" data-teaching-example="${index}">${icon('play')}运行并追踪</button></div></details>`).join('')}</section>`
      );
    root
      .querySelector('.lesson-workspace')!
      .insertAdjacentHTML(
        'afterend',
        '<section class="supplemental-active" hidden><div class="supplemental-active-heading"><div><span class="eyebrow gold">助教补充例子</span><h2></h2><p></p></div><button class="button quiet small" data-close-teaching-example>返回本课原示例</button></div><div class="supplemental-workspace"></div><details class="expected-output"><summary>查看例子的预期输出</summary><pre></pre></details></section>'
      );
  }
  function paintSummary() {
    const p = readProgress(),
      checks = p.checks[key],
      marked = p.completed.includes(key);
    root.querySelector('.lesson-progress-badges')!.innerHTML =
      `<span>${icon('book')}${marked ? '个人自评：已理解' : '个人自评：未标记'}</span><span class="${checks?.quiz?.correct === lesson.quiz.length ? 'checked' : ''}">${icon('check')}理解检查 ${checks?.quiz ? `${checks.quiz.correct}/${checks.quiz.total}` : '尚未完成'}</span>${lesson.exercise ? `<span class="${checks?.practice?.passed === lesson.exercise.cases.length ? 'checked' : ''}">${icon('code')}练习自测 ${checks?.practice ? `${checks.practice.passed}/${checks.practice.total}` : '尚未完成'}</span>` : ''}`;
  }
  paintSummary();
  function ensure(tab: string) {
    if (tab === 'observe' && !example) {
      example = mountExecution(root.querySelector<HTMLElement>('.lesson-workspace')!, {
        language,
        lesson: id,
        code: lesson.code,
        input: lesson.input,
        files: lesson.files,
        view: lesson.view,
        compact: false,
      });
      prediction.value = example.draft.prediction;
    }
    if (tab === 'quiz' && !disposeQuiz)
      disposeQuiz = mountQuiz(
        root.querySelector<HTMLElement>('#panel-quiz')!,
        language,
        lesson,
        paintSummary
      );
    if (tab === 'exercise' && lesson.exercise && !disposeExercise)
      disposeExercise = mountExercise(
        root.querySelector<HTMLElement>('#panel-exercise')!,
        language,
        lesson,
        paintSummary
      );
  }
  function tab(name: string) {
    if (!tabs.some(([id]) => id === name)) return;
    currentTab = name;
    root.querySelectorAll<HTMLElement>('[data-lesson-tab]').forEach((button) => {
      const active = button.dataset.lessonTab === name;
      button.classList.toggle('selected', active);
      button.setAttribute('aria-selected', String(active));
      button.tabIndex = active ? 0 : -1;
    });
    root
      .querySelectorAll<HTMLElement>('.lesson-panel')
      .forEach((panel) => (panel.hidden = panel.id !== `panel-${name}`));
    ensure(name);
  }
  function supplementClick(event: Event) {
    const target = (event.target as Element).closest<HTMLElement>(
      '[data-teaching-example],[data-close-teaching-example]'
    );
    if (!target) return;
    const original = root.querySelector<HTMLElement>('.lesson-workspace')!;
    const extra = root.querySelector<HTMLElement>('.supplemental-active')!;
    const experiment = root.querySelector<HTMLElement>('.lesson-experiment')!;
    const expected = root.querySelector<HTMLElement>('#panel-observe > .expected-output')!;
    supplement?.dispose();
    supplement = undefined;
    if (target.hasAttribute('data-close-teaching-example')) {
      extra.hidden = true;
      original.hidden = false;
      experiment.hidden = false;
      expected.hidden = false;
      return;
    }
    const item = supplements[Number(target.dataset.teachingExample)];
    if (!item) return;
    tab('observe');
    original.hidden = true;
    experiment.hidden = true;
    expected.hidden = true;
    extra.hidden = false;
    extra.querySelector('h2')!.textContent = item.title;
    extra.querySelector('p')!.textContent = item.description;
    extra.querySelector('.expected-output pre')!.textContent = item.expectedOutput || '（无标准输出）';
    supplement = mountExecution(extra.querySelector<HTMLElement>('.supplemental-workspace')!, {
      language,
      lesson: `${id}:teaching:${item.id}`,
      code: item.code,
      input: item.input,
      view: lesson.view,
    });
    extra.scrollIntoView({ block: 'start', behavior: 'smooth' });
    extra.querySelector<HTMLButtonElement>('[data-close-teaching-example]')!.focus({ preventScroll: true });
  }
  let comparisonLanguage = related[0]?.language;
  function paintComparison() {
    const item = related.find((item) => item.language === comparisonLanguage);
    if (!item) return;
    comparison?.destroy();
    drawer.innerHTML = `<div class="comparison-header"><span class="eyebrow">ANOTHER LANGUAGE, ANOTHER MODEL</span><button class="icon-button button small" data-lesson-action="close-comparison" aria-label="关闭语言对照">${icon('close')}</button><h2>相近概念，<br>看清语义差异。</h2></div><div class="comparison-language-tabs">${related.map((r) => `<button class="${r.language === comparisonLanguage ? 'selected' : ''}" data-comparison="${r.language}" aria-pressed="${r.language === comparisonLanguage}">${languageNames[r.language]}</button>`).join('')}</div><div class="comparison-explanation"><span class="eyebrow gold">${languageNames[item.language]} · ${esc(item.lesson.title)}</span><p>${esc(item.lesson.summary)}</p><p>${esc(item.lesson.sections[0].body)}</p></div><div class="comparison-code"></div><a class="button quiet" href="${lessonUrl(item.language, item.lesson.id)}">阅读完整对应课程${icon('arrow')}</a><div class="comparison-footnote">相近主题可比较，不代表语言机制完全等价；示例耗时不能用于推断语言整体性能。</div>`;
    comparison = new CodeEditor(
      drawer.querySelector<HTMLElement>('.comparison-code')!,
      item.language,
      item.lesson.code,
      { readonly: true, label: `${languageNames[item.language]} 对照示例` }
    );
  }
  function toggleComparison(open: boolean) {
    drawerOpen = open;
    drawer.hidden = !open;
    shell.classList.toggle('comparison-open', open);
    root.querySelector('.compare-open')?.setAttribute('aria-expanded', String(open));
    if (open) paintComparison();
    else {
      comparison?.destroy();
      comparison = undefined;
    }
  }
  const click = (event: Event) => {
    const target = (event.target as Element).closest<HTMLElement>(
      '[data-lesson-tab],[data-goto],[data-lesson-action],[data-comparison]'
    );
    if (!target) return;
    if (target.dataset.lessonTab) tab(target.dataset.lessonTab);
    else if (target.dataset.goto) {
      tab(target.dataset.goto);
      root.querySelector<HTMLElement>(`[data-lesson-tab="${currentTab}"]`)!.focus();
    } else if (target.dataset.comparison) {
      comparisonLanguage = target.dataset.comparison as CourseLanguage;
      paintComparison();
    } else if (target.dataset.lessonAction === 'comparison') toggleComparison(!drawerOpen);
    else if (target.dataset.lessonAction === 'close-comparison') {
      toggleComparison(false);
      root.querySelector<HTMLButtonElement>('.compare-open')?.focus();
    } else if (target.dataset.lessonAction === 'mark') {
      const p = readProgress(),
        marked = p.completed.includes(key);
      p.completed = marked ? p.completed.filter((k) => k !== key) : [...p.completed, key];
      if (!saveProgress(p)) {
        toast('浏览器未能保存个人标记。');
        return;
      }
      target.setAttribute('aria-pressed', String(!marked));
      target.innerHTML = icon('check') + (marked ? '我已理解这一课' : '已标记理解');
      paintSummary();
    }
  };
  const changePrediction = () => {
    if (example) example.draft.prediction = prediction.value;
  };
  const keydown = (event: KeyboardEvent) => {
    if ((event.target as Element).closest('.directory-drawer')) return;
    if (event.key === 'Escape' && drawerOpen) {
      toggleComparison(false);
      root.querySelector<HTMLButtonElement>('.compare-open')?.focus();
      return;
    }
    const target = (event.target as HTMLElement).closest<HTMLElement>('[data-lesson-tab]');
    if (!target) return;
    const i = tabs.findIndex(([name]) => name === target.dataset.lessonTab);
    let next = i;
    if (event.key === 'ArrowRight') next = (i + 1) % tabs.length;
    else if (event.key === 'ArrowLeft') next = (i + tabs.length - 1) % tabs.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = tabs.length - 1;
    else return;
    event.preventDefault();
    tab(tabs[next][0]);
    root.querySelector<HTMLElement>(`[data-lesson-tab="${tabs[next][0]}"]`)!.focus();
  };
  const codeDetails = root.querySelector<HTMLDetailsElement>('.lesson-code-preview')!;
  const previewToggle = () => {
    if (codeDetails.open && !preview)
      preview = new CodeEditor(root.querySelector<HTMLElement>('.preview-editor')!, language, lesson.code, {
        readonly: true,
        label: '本课示例预览',
      });
  };
  root.addEventListener('click', click);
  root.addEventListener('click', supplementClick);
  root.addEventListener('keydown', keydown);
  prediction.addEventListener('input', changePrediction);
  codeDetails.addEventListener('toggle', previewToggle);
  return () => {
    example?.dispose();
    supplement?.dispose();
    disposeQuiz?.();
    disposeExercise?.();
    preview?.destroy();
    comparison?.destroy();
    disposeDirectory();
    root.removeEventListener('click', click);
    root.removeEventListener('click', supplementClick);
    root.removeEventListener('keydown', keydown);
    prediction.removeEventListener('input', changePrediction);
    codeDetails.removeEventListener('toggle', previewToggle);
  };
}

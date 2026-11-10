import {
  getTraceExample,
  traceExamples,
  getCourse,
  isCourseLanguage,
  relatedLessons,
  languageNames,
  type LessonId,
} from '../content/curriculum.ts';
import { lessonUrl, directoryUrl } from '../model/navigation.ts';
import { icon, esc } from '../ui/icons.ts';
import { mountExecution } from '../ui/execution.ts';
import { breadcrumb } from './shared.ts';
import { toast } from '../state.ts';
import type { Language } from '../types.ts';

export function mountTrace(root: HTMLElement, language: Language, id: LessonId) {
  const lesson = getTraceExample(language, id)!;
  const examples = isCourseLanguage(language)
    ? getCourse(language)
        .chapters.map(
          (chapter) =>
            `<optgroup label="${esc(chapter.title)}">${chapter.lessons.map((item) => `<option value="${item}" ${item === id ? 'selected' : ''}>${esc(getTraceExample(language, item)!.short)}</option>`).join('')}</optgroup>`
        )
        .join('')
    : traceExamples(language)
        .map(
          (item) =>
            `<option value="${item.id}" ${item.id === id ? 'selected' : ''}>${esc(item.short)}</option>`
        )
        .join('');
  root.innerHTML = `<section class="trace-page page-enter"><div class="trace-page-heading"><div>${breadcrumb(['程序追踪', lesson.title])}<h1>看见程序，正在发生。</h1><p>运行自己的代码，沿实际执行观察变量、对象关系与调用状态。</p></div><div class="trace-context"><label>语言<select class="trace-language-select" aria-label="追踪语言">${(['c', 'cpp', 'python', 'java', 'javascript'] as Language[]).map((l) => `<option value="${l}" ${l === language ? 'selected' : ''}>${languageNames[l]}</option>`).join('')}</select></label><label>课程示例<select class="trace-example-select" aria-label="选择追踪示例">${examples}</select></label>${isCourseLanguage(language) ? `<a class="button quiet" href="${lessonUrl(language, id)}">${icon('back')}返回本课</a>` : `<a class="button quiet" href="${directoryUrl('c')}">${icon('book')}查看语言课程</a>`}</div></div><div class="full-workspace"></div><div class="workspace-footnote"><span>${icon('keyboard')}编辑器内按 Ctrl / ⌘ + Enter 运行</span><span>实际运行 · 快照回放 · 编译与解释组件按需载入</span></div></section>`;
  const execution = mountExecution(root.querySelector<HTMLElement>('.full-workspace')!, {
    language,
    lesson: id,
    code: lesson.code,
    input: lesson.input,
    files: lesson.files,
    view: lesson.view,
  });
  const change = (event: Event) => {
    const target = event.target as HTMLSelectElement;
    if (target.matches('.trace-language-select')) {
      const next = target.value as Language;
      const related = isCourseLanguage(language)
        ? relatedLessons(language, id).find((r) => r.language === next)
        : undefined;
      const nextId = getTraceExample(next, id) ? id : related?.lesson.id || 'functions';
      if (nextId !== id)
        toast(
          `已切换到 ${languageNames[next]} 的“${getTraceExample(next, nextId)!.short}”示例。各语言保留独立课程目录。`
        );
      location.hash = lessonUrl(next, nextId, 'trace');
    } else if (target.matches('.trace-example-select'))
      location.hash = lessonUrl(language, target.value, 'trace');
  };
  root.addEventListener('change', change);
  return () => {
    execution.dispose();
    root.removeEventListener('change', change);
  };
}

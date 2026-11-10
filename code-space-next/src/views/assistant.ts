import {
  courseLanguages,
  getCourse,
  getLesson,
  getPublishedTeachingLesson,
  languageNames,
  orderedLessons,
} from '../content/curriculum.ts';
import type { CourseLanguage } from '../content/course-types.ts';
import {
  emptyTeachingPack,
  parseTeachingPack,
  type TeachingExample,
  type TeachingLesson,
} from '../model/teaching-pack.ts';
import { matchOutput } from '../model/learning.ts';
import { RuntimeClient } from '../runtime/client.ts';
import { esc, icon } from '../ui/icons.ts';

const maxFileBytes = 8 * 1024 * 1024;
const session = {
  pack: emptyTeachingPack(),
  language: 'c' as CourseLanguage,
  lessonId: 'output',
  dirty: false,
};
window.addEventListener('beforeunload', (event) => {
  if (session.dirty) {
    event.preventDefault();
    event.returnValue = '';
  }
});

function seed(language: CourseLanguage, lessonId: string): TeachingLesson {
  const published = getPublishedTeachingLesson(language, lessonId);
  return {
    language,
    lessonId,
    sections: structuredClone(getLesson(language, lessonId)!.sections),
    examples: structuredClone(published?.examples || []),
  };
}

function selectedLesson(): TeachingLesson {
  return (
    session.pack.lessons.find(
      (item) => item.language === session.language && item.lessonId === session.lessonId
    ) || seed(session.language, session.lessonId)
  );
}

function exampleFor(language: CourseLanguage, lessonId: string): TeachingExample {
  const lesson = getLesson(language, lessonId)!;
  const sample = lesson.files && Object.keys(lesson.files).length ? getLesson(language, 'output')! : lesson;
  return {
    id: 'example-' + crypto.randomUUID().replaceAll('-', '').slice(0, 16),
    title: '我的程序例子',
    description: '请根据教学目标修改示例，并说明需要观察什么。',
    code: sample.code,
    input: sample.input,
    expectedOutput: sample.expectedOutput,
  };
}

export function mountAssistant(root: HTMLElement) {
  let active = selectedLesson();
  let client: RuntimeClient | undefined;
  let runGeneration = 0,
    disposed = false,
    guideOpen = true;

  function cancelRun() {
    runGeneration++;
    client?.cancel();
    client = undefined;
  }
  function markChanged() {
    const index = session.pack.lessons.findIndex(
      (item) => item.language === active.language && item.lessonId === active.lessonId
    );
    if (index < 0) session.pack.lessons.push(active);
    else session.pack.lessons[index] = active;
    session.dirty = true;
    const badge = root.querySelector<HTMLElement>('.studio-draft-status');
    if (badge) badge.textContent = `内容包中有 ${session.pack.lessons.length} 门课程 · 修改尚未导出`;
  }
  function status(message: string, error = false) {
    const target = root.querySelector<HTMLElement>('.studio-message');
    if (target) {
      target.textContent = message;
      target.classList.toggle('is-error', error);
    }
  }
  function preview() {
    const target = root.querySelector<HTMLElement>('.studio-preview-body');
    if (!target) return;
    const lesson = getLesson(active.language, active.lessonId)!;
    target.innerHTML = `<span class="eyebrow gold">${esc(languageNames[active.language])} · 课程预览</span><h2>${esc(lesson.title)}</h2><div class="studio-preview-sections">${active.sections.map((section) => `<section><h3>${esc(section.title || '未填写标题')}</h3><p>${esc(section.body || '正文尚未填写。')}</p></section>`).join('')}</div><h3 class="studio-preview-examples-title">补充程序例子 · ${active.examples.length}</h3>${active.examples.length ? active.examples.map((example) => `<div class="studio-preview-example"><b>${esc(example.title || '未填写标题')}</b><p>${esc(example.description)}</p><pre><code>${esc(example.code)}</code></pre></div>`).join('') : '<p class="muted">还没有添加补充例子。</p>'}`;
  }
  function render() {
    cancelRun();
    const guide = root.querySelector<HTMLDetailsElement>('.studio-guide');
    if (guide) guideOpen = guide.open;
    const course = getCourse(session.language);
    const lessons = orderedLessons(session.language);
    root.innerHTML = `<section class="teaching-studio page-enter"><div class="studio-heading"><div><span class="eyebrow gold">ASTRA · TEACHING STUDIO</span><h1>助教内容工作台</h1><p>编辑课程知识点与程序例子，导出后交给管理员审核发布。</p></div><div class="studio-actions"><button class="button quiet" data-studio-action="choose-file">${icon('book')}导入内容包</button><input type="file" accept=".json,application/json" data-file-import hidden><button class="button gold-button" data-studio-action="export">${icon('into')}导出内容包</button></div></div><p class="studio-draft-status" role="status">内容包中有 ${session.pack.lessons.length} 门课程 · ${session.dirty ? '修改尚未导出' : '当前没有未导出的修改'}</p><div class="studio-message" role="status"></div>
    <details class="studio-guide" ${guideOpen ? 'open' : ''}><summary>操作指南 · 第一次使用请看这里</summary><div class="studio-guide-grid"><div><h2>从一个知识点开始</h2><ol><li>选择语言和课程，直接修改知识点标题、正文，也可以添加新知识点。正文按纯文本显示，保留换行。</li><li>在“程序演示例子”中填写代码、输入和预期输出；点击“试运行”核对结果。新增例子会先带入一个现有示例供修改。</li><li>点击“导出内容包”下载 JSON 文件，发给负责发布的人。下次可导入该文件继续编辑。</li></ol><p>编辑只保留在当前浏览器会话中；导出并交付后，经管理员检查和重新发布才会影响学生页面。当前例子支持标准输入，暂不配置虚拟文件。</p></div><div><h2>示例：C 语言输出</h2><p>选择 C 语言的“输出”相关课程，新增例子后可以这样写：</p><pre><code>#include &lt;stdio.h&gt;

int main(void) {
    printf("Hello, Astra!\\n");
    return 0;
}</code></pre><p>标准输入留空；预期输出填写 <code>Hello, Astra!</code>。运行结果一致后再导出。改写后的 C 代码首次试运行可能需要下载编译组件；Java 运行需要联网。</p></div></div></details>
    <div class="studio-layout"><div class="studio-editor"><section class="studio-block"><div class="studio-block-head"><div><span class="eyebrow">01 / SELECT A LESSON</span><h2>选择现有课程</h2></div></div><div class="studio-selects"><label>编程语言<select data-studio-language>${courseLanguages.map((language) => `<option value="${language}" ${language === session.language ? 'selected' : ''}>${esc(languageNames[language])}</option>`).join('')}</select></label><label>知识点所在课程<select data-studio-lesson>${course.chapters.map((chapter) => `<optgroup label="${esc(chapter.title)}">${chapter.lessons.map((id) => `<option value="${esc(id)}" ${id === session.lessonId ? 'selected' : ''}>${esc(lessons.find((lesson) => lesson.id === id)!.title)}</option>`).join('')}</optgroup>`).join('')}</select></label></div><p class="studio-hint">可在多门课程之间切换；本次修改会暂存在工作台中。</p></section>
    <section class="studio-block"><div class="studio-block-head"><div><span class="eyebrow">02 / EXPLAIN</span><h2>知识点课文</h2><p>每个知识点由一个标题和一段正文组成。</p></div><button class="button quiet small" data-studio-action="add-section" ${active.sections.length >= 30 ? 'disabled' : ''}>＋ 添加知识点</button></div><div class="studio-edit-list">${active.sections.map((section, i) => `<article class="studio-edit-card"><div class="studio-item-heading"><b>知识点 ${String(i + 1).padStart(2, '0')}</b><button class="text-action" data-studio-action="remove-section" data-index="${i}" ${active.sections.length === 1 ? 'disabled' : ''}>删除</button></div><label>标题<input data-section="${i}" data-field="title" maxlength="100" value="${esc(section.title)}"></label><label>正文<textarea data-section="${i}" data-field="body" rows="5" maxlength="8000">${esc(section.body)}</textarea></label></article>`).join('')}</div></section>
    <section class="studio-block"><div class="studio-block-head"><div><span class="eyebrow">03 / DEMONSTRATE</span><h2>程序演示例子</h2><p>补充例子不会替换课程原有的运行示例。</p></div><button class="button quiet small" data-studio-action="add-example" ${active.examples.length >= 30 ? 'disabled' : ''}>＋ 添加程序例子</button></div>${active.examples.length ? `<div class="studio-edit-list">${active.examples.map((example, i) => `<article class="studio-edit-card"><div class="studio-item-heading"><b>程序例子 ${String(i + 1).padStart(2, '0')}</b><button class="text-action" data-studio-action="remove-example" data-index="${i}">删除</button></div><label>例子标题<input data-example="${i}" data-field="title" maxlength="100" value="${esc(example.title)}"></label><label>例子说明<textarea data-example="${i}" data-field="description" rows="2" maxlength="4000">${esc(example.description)}</textarea></label><label>程序代码<textarea class="studio-code" data-example="${i}" data-field="code" rows="8" spellcheck="false" maxlength="65536">${esc(example.code)}</textarea></label><div class="studio-io"><label>标准输入<textarea class="studio-code" data-example="${i}" data-field="input" rows="3" spellcheck="false" maxlength="65536">${esc(example.input)}</textarea></label><label>预期输出<textarea class="studio-code" data-example="${i}" data-field="expectedOutput" rows="3" spellcheck="false" maxlength="65536">${esc(example.expectedOutput)}</textarea></label></div><div class="studio-example-actions"><button class="button quiet small" data-studio-action="run" data-index="${i}">${icon('play')}试运行</button><span data-run-status="${i}" role="status">运行后可核对预期输出。</span></div><pre class="studio-run-output" data-run-output="${i}" hidden></pre></article>`).join('')}</div>` : '<p class="studio-empty">还没有补充例子。点击“添加程序例子”，从一个可运行的模板开始。</p>'}</section></div><aside class="studio-preview"><div class="studio-preview-heading"><span>学生视角</span><span>实时预览</span></div><div class="studio-preview-body"></div><p class="studio-hint">此处仅供预览；只有导出、合入并重新发布后，学生才会看到。</p></aside></div></section>`;
    preview();
  }
  function lessonChange(language: CourseLanguage, id: string) {
    session.language = language;
    session.lessonId = id;
    active = selectedLesson();
    render();
  }
  async function runExample(index: number) {
    cancelRun();
    const item = active.examples[index],
      language = active.language;
    if (!item?.code.trim()) {
      status('请先填写程序代码。', true);
      return;
    }
    const token = ++runGeneration;
    const runStatus = root.querySelector<HTMLElement>(`[data-run-status="${index}"]`)!;
    const output = root.querySelector<HTMLElement>(`[data-run-output="${index}"]`)!;
    const expected = item.expectedOutput;
    runStatus.textContent = '正在准备运行环境……';
    output.hidden = true;
    client = new RuntimeClient();
    try {
      const result = await client.run({ language, code: item.code, input: item.input }, (message) => {
        if (!disposed && token === runGeneration) runStatus.textContent = message;
      });
      if (disposed || token !== runGeneration) return;
      runStatus.textContent = result.error
        ? '运行未完成，请查看诊断。'
        : matchOutput(result.stdout, expected)
          ? '运行成功，输出与预期一致。'
          : '运行成功，但输出与预期不同。';
      output.hidden = false;
      output.textContent = result.error || result.stdout || '（无标准输出）';
    } catch (error) {
      if (!disposed && token === runGeneration) {
        runStatus.textContent = '运行未完成。';
        output.hidden = false;
        output.textContent = error instanceof Error ? error.message : String(error);
      }
    }
  }
  function exportPack() {
    if (!session.pack.lessons.length) {
      status('请先修改一门课程，再导出内容包。', true);
      return;
    }
    try {
      const valid = parseTeachingPack(session.pack, (language, id) => !!getLesson(language, id));
      const json = JSON.stringify(valid, null, 2) + '\n';
      if (new TextEncoder().encode(json).byteLength > maxFileBytes)
        throw new Error('内容包不能超过 8 MiB，请拆分课程后导出。');
      const url = URL.createObjectURL(new Blob([json], { type: 'application/json;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'astra-teaching-pack.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      session.dirty = false;
      root.querySelector<HTMLElement>('.studio-draft-status')!.textContent =
        `已导出 ${valid.lessons.length} 门课程 · 继续修改后请再次导出`;
      status('内容包已下载。请将 JSON 文件交给负责审核和发布的人。');
    } catch (error) {
      status(error instanceof Error ? error.message : String(error), true);
    }
  }
  async function importFile(file: File) {
    if (
      session.pack.lessons.length &&
      !window.confirm('导入会替换当前工作台中的内容。请确认已导出需要保留的修改。')
    )
      return;
    try {
      if (file.size > maxFileBytes) throw new Error('内容包不能超过 8 MiB。');
      const pack = parseTeachingPack(
        JSON.parse(await file.text()),
        (language, id) => !!getLesson(language, id)
      );
      session.pack = pack;
      session.dirty = false;
      if (pack.lessons[0]) {
        session.language = pack.lessons[0].language;
        session.lessonId = pack.lessons[0].lessonId;
      }
      active = selectedLesson();
      render();
      status(`已导入 ${pack.lessons.length} 门课程，可以继续编辑。`);
    } catch (error) {
      status(error instanceof Error ? error.message : '内容包无法读取。', true);
    }
  }
  const input = (event: Event) => {
    const target = event.target as HTMLInputElement | HTMLTextAreaElement;
    const section = target.dataset.section,
      example = target.dataset.example,
      field = target.dataset.field;
    if (section !== undefined && (field === 'title' || field === 'body')) {
      active.sections[Number(section)][field] = target.value;
    } else if (
      example !== undefined &&
      (field === 'title' ||
        field === 'description' ||
        field === 'code' ||
        field === 'input' ||
        field === 'expectedOutput')
    ) {
      active.examples[Number(example)][field] = target.value;
    } else return;
    const wasRunning = !!client;
    cancelRun();
    markChanged();
    preview();
    if (wasRunning) {
      root
        .querySelectorAll<HTMLElement>('[data-run-status]')
        .forEach((node) => (node.textContent = '内容已修改，请重新试运行。'));
      root.querySelectorAll<HTMLElement>('[data-run-output]').forEach((node) => (node.hidden = true));
    }
  };
  const change = (event: Event) => {
    const target = event.target as HTMLInputElement | HTMLSelectElement;
    if (target.matches('[data-studio-language]')) {
      const language = target.value as CourseLanguage;
      lessonChange(language, orderedLessons(language)[0].id);
    } else if (target.matches('[data-studio-lesson]')) lessonChange(session.language, target.value);
    else if (
      target instanceof HTMLInputElement &&
      target.matches('[data-file-import]') &&
      target.files?.[0]
    ) {
      void importFile(target.files[0]);
      target.value = '';
    }
  };
  const click = (event: Event) => {
    const target = (event.target as Element).closest<HTMLButtonElement>('[data-studio-action]');
    if (!target || target.disabled) return;
    const index = Number(target.dataset.index);
    switch (target.dataset.studioAction) {
      case 'add-section':
        active.sections.push({ title: '', body: '' });
        markChanged();
        render();
        break;
      case 'remove-section':
        if (active.sections.length > 1) {
          active.sections.splice(index, 1);
          markChanged();
          render();
        }
        break;
      case 'add-example':
        active.examples.push(exampleFor(active.language, active.lessonId));
        markChanged();
        render();
        break;
      case 'remove-example':
        active.examples.splice(index, 1);
        markChanged();
        render();
        break;
      case 'run':
        void runExample(index);
        break;
      case 'choose-file':
        root.querySelector<HTMLInputElement>('[data-file-import]')!.click();
        break;
      case 'export':
        exportPack();
        break;
    }
  };
  root.addEventListener('input', input);
  root.addEventListener('change', change);
  root.addEventListener('click', click);
  render();
  return () => {
    disposed = true;
    cancelRun();
    root.removeEventListener('input', input);
    root.removeEventListener('change', change);
    root.removeEventListener('click', click);
  };
}

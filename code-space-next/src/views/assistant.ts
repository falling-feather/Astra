import { lessonText } from '../ui/lesson-text.ts';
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

type ExampleCheck = {
  kind: 'running' | 'passed' | 'mismatch' | 'error' | 'pending';
  message: string;
  output?: string;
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
  let running: { item: TeachingExample; client: RuntimeClient } | undefined;
  const checks = new WeakMap<TeachingExample, ExampleCheck>();
  let disposed = false;
  let guideOpen = false;

  function showCheck(item: TeachingExample, check: ExampleCheck) {
    checks.set(item, check);
    const index = active.examples.indexOf(item);
    const label = root.querySelector<HTMLElement>(`[data-run-status="${index}"]`);
    const output = root.querySelector<HTMLElement>(`[data-run-output="${index}"]`);
    const button = root.querySelector<HTMLButtonElement>(`[data-studio-action="run"][data-index="${index}"]`);
    if (!label || !output || !button) return;
    label.dataset.kind = check.kind;
    label.textContent = check.message;
    output.hidden = check.output === undefined;
    output.textContent = check.output ?? '';
    button.innerHTML = check.kind === 'running' ? `${icon('stop')}停止试运行` : `${icon('play')}试运行`;
  }
  function cancelRun(message = '已停止试运行。') {
    if (!running) return;
    const { item, client } = running;
    running = undefined;
    client.cancel();
    showCheck(item, { kind: 'pending', message });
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
    target.innerHTML = `<span class="eyebrow gold">${esc(languageNames[active.language])} · 课程预览</span><h2>${esc(lesson.title)}</h2><div class="studio-preview-sections">${active.sections.map((section) => `<section><h3>${esc(section.title || '未填写标题')}</h3>${lessonText(section.body || '正文尚未填写。')}</section>`).join('')}</div><h3 class="studio-preview-examples-title">补充程序例子 · ${active.examples.length}</h3>${active.examples.length ? active.examples.map((example) => `<div class="studio-preview-example"><b>${esc(example.title || '未填写标题')}</b><p>${esc(example.description)}</p><pre><code>${esc(example.code)}</code></pre></div>`).join('') : '<p class="muted">还没有添加补充例子。</p>'}`;
  }
  function render() {
    cancelRun();
    const guide = root.querySelector<HTMLDetailsElement>('.studio-guide');
    if (guide) guideOpen = guide.open;
    const course = getCourse(session.language);
    const lessons = orderedLessons(session.language);
    const enter = root.querySelector('.teaching-studio') ? '' : ' page-enter';
    root.innerHTML = `<section class="teaching-studio${enter}">
      <header class="studio-heading">
        <div class="studio-identity">
          <div><div class="overline">TEACHING STUDIO　✦</div><h1>助教工作台</h1><p>编辑课文、试运行例题，导出内容包交给管理员审核。</p></div>
        </div>
        <div class="studio-actions">
          <button class="button quiet" data-studio-action="choose-file">导入内容包</button>
          <input type="file" accept=".json,application/json" data-file-import hidden>
          <button class="button gold-button" data-studio-action="export">${icon('into')}导出内容包</button>
        </div>
      </header>
      <div class="studio-status-bar">
        <p class="studio-draft-status" role="status">内容包中有 ${session.pack.lessons.length} 门课程 · ${session.dirty ? '修改尚未导出' : '当前没有未导出的修改'}</p>
        <p class="studio-message" role="status"></p>
      </div>
      <details class="studio-guide" ${guideOpen ? 'open' : ''}>
        <summary>${icon('info')}操作指南</summary>
        <div class="studio-guide-grid">
          <div>
            <ol>
              <li>选择课程，编辑知识点的标题和正文。右侧会同步显示学生看到的文字。</li>
              <li>添加程序例子，填写要观察的现象、代码、标准输入和预期输出。点击「试运行」核对结果。</li>
              <li>导出 JSON 交给管理员审核发布。下次打开工作台，可以导入同一文件继续编辑。</li>
            </ol>
            <p>刷新前请先导出草稿。例子支持标准输入。自定义 C 程序首次运行需要准备编译组件，Java 首次运行需要联网。</p>
          </div>
          <div>
            <h2>C 语言例子 · 输出</h2>
            <pre><code>#include &lt;stdio.h&gt;

int main(void) {
    printf("Hello, Astra!\\n");
    return 0;
}</code></pre>
            <p>标准输入留空，预期输出填写 <code>Hello, Astra!</code>。</p>
          </div>
        </div>
      </details>
      <div class="studio-layout">
        <div class="studio-editor">
          <section class="studio-block studio-course-picker">
            <div class="studio-block-head">
              <h2>选择课程</h2>
              <div class="studio-jump" aria-label="跳到本课">
                <button class="button quiet small" data-studio-action="jump-sections">知识点</button>
                <button class="button quiet small" data-studio-action="jump-examples">程序例子</button>
              </div>
            </div>
            <div class="studio-selects">
              <label>编程语言<select data-studio-language>${courseLanguages.map((language) => `<option value="${language}" ${language === session.language ? 'selected' : ''}>${esc(languageNames[language])}</option>`).join('')}</select></label>
              <label>课程<select data-studio-lesson>${course.chapters.map((chapter) => `<optgroup label="${esc(chapter.title)}">${chapter.lessons.map((id) => `<option value="${esc(id)}" ${id === session.lessonId ? 'selected' : ''}>${esc(lessons.find((lesson) => lesson.id === id)!.title)}</option>`).join('')}</optgroup>`).join('')}</select></label>
            </div>
          </section>
          <section class="studio-block" data-studio-section="sections">
            <div class="studio-block-head">
              <h2>知识点课文</h2>
              <button class="button quiet small" data-studio-action="add-section" ${active.sections.length >= 30 ? 'disabled' : ''}>＋ 添加知识点</button>
            </div>
            <div class="studio-edit-list">${active.sections
              .map(
                (section, i) => `
              <article class="studio-edit-card">
                <div class="studio-item-heading"><b>知识点 ${i + 1}</b><button class="text-action" data-studio-action="remove-section" data-index="${i}" aria-label="删除知识点 ${i + 1}" ${active.sections.length === 1 ? 'disabled' : ''}>删除</button></div>
                <label>标题<input data-section="${i}" data-field="title" maxlength="100" value="${esc(section.title)}"></label>
                <label>正文<textarea data-section="${i}" data-field="body" rows="4" maxlength="8000">${esc(section.body)}</textarea></label>
              </article>`
              )
              .join('')}</div>
          </section>
          <section class="studio-block" data-studio-section="examples">
            <div class="studio-block-head">
              <h2>程序演示例子</h2>
              <button class="button quiet small" data-studio-action="add-example" ${active.examples.length >= 30 ? 'disabled' : ''}>＋ 添加程序例子</button>
            </div>
            ${
              active.examples.length
                ? `<div class="studio-edit-list">${active.examples
                    .map(
                      (example, i) => `
              <article class="studio-edit-card">
                <div class="studio-item-heading"><b>程序例子 ${i + 1}</b><button class="text-action" data-studio-action="remove-example" data-index="${i}" aria-label="删除程序例子 ${i + 1}">删除</button></div>
                <label>例子标题<input data-example="${i}" data-field="title" maxlength="100" value="${esc(example.title)}"></label>
                <label>例子说明<textarea data-example="${i}" data-field="description" rows="2" maxlength="4000">${esc(example.description)}</textarea></label>
                <label>程序代码<textarea class="studio-code" data-example="${i}" data-field="code" rows="8" spellcheck="false" maxlength="65536">${esc(example.code)}</textarea></label>
                <div class="studio-io">
                  <label>标准输入<textarea class="studio-code" data-example="${i}" data-field="input" rows="3" spellcheck="false" maxlength="65536">${esc(example.input)}</textarea></label>
                  <label>预期输出<textarea class="studio-code" data-example="${i}" data-field="expectedOutput" rows="3" spellcheck="false" maxlength="65536">${esc(example.expectedOutput)}</textarea></label>
                </div>
                <div class="studio-example-actions"><button class="button quiet small" data-studio-action="run" data-index="${i}">${icon('play')}试运行</button><span data-run-status="${i}" role="status">运行后可核对预期输出。</span></div>
                <pre class="studio-run-output" data-run-output="${i}" hidden></pre>
              </article>`
                    )
                    .join('')}</div>`
                : '<p class="studio-empty">可基于本课的运行示例添加补充例子。</p>'
            }
          </section>
        </div>
        <aside class="studio-preview" aria-label="学生预览">
          <div class="studio-preview-heading"><b>学生预览</b><span>随编辑更新</span></div>
          <div class="studio-preview-body" tabindex="0" aria-label="课程预览内容"></div>
          <p class="studio-hint">发布后，学生才能在课程里看到这些修改。</p>
        </aside>
      </div>
    </section>`;
    preview();
    for (const item of active.examples) {
      const check = checks.get(item);
      if (check) showCheck(item, check);
    }
  }
  function lessonChange(language: CourseLanguage, id: string) {
    session.language = language;
    session.lessonId = id;
    active = selectedLesson();
    render();
  }
  async function runExample(index: number) {
    const item = active.examples[index];
    if (running?.item === item) {
      cancelRun();
      return;
    }
    if (!item?.code.trim()) {
      if (item) showCheck(item, { kind: 'error', message: '请先填写程序代码。' });
      return;
    }
    cancelRun();
    const request = { item, client: new RuntimeClient() };
    running = request;
    const expected = item.expectedOutput;
    showCheck(item, { kind: 'running', message: '正在准备运行环境…' });
    try {
      const result = await request.client.run(
        { language: active.language, code: item.code, input: item.input },
        (message) => {
          if (!disposed && running === request) showCheck(item, { kind: 'running', message });
        }
      );
      if (disposed || running !== request) return;
      const matches = matchOutput(result.stdout, expected);
      showCheck(item, {
        kind: result.error ? 'error' : matches ? 'passed' : 'mismatch',
        message: result.error
          ? '运行未完成，请查看诊断。'
          : matches
            ? '输出与预期一致。'
            : '输出与预期不同。',
        output: result.error || result.stdout || '（无标准输出）',
      });
    } catch (error) {
      if (!disposed && running === request) {
        showCheck(item, {
          kind: 'error',
          message: '运行未完成。',
          output: error instanceof Error ? error.message : String(error),
        });
      }
    } finally {
      if (running === request) {
        running = undefined;
        request.client.cancel();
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
      status('已生成内容包。请将 JSON 文件交给负责审核和发布的人。');
    } catch (error) {
      status(error instanceof Error ? error.message : String(error), true);
    }
  }
  async function importFile(file: File) {
    try {
      if (file.size > maxFileBytes) throw new Error('内容包不能超过 8 MiB。');
      const pack = parseTeachingPack(
        JSON.parse(await file.text()),
        (language, id) => !!getLesson(language, id)
      );
      if (disposed) return;
      if (session.dirty && !window.confirm('当前有尚未导出的修改。继续导入会替换这些修改。')) return;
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
      if (!disposed) status(error instanceof Error ? error.message : '内容包无法读取。', true);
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
      const item = active.examples[Number(example)];
      if (item[field] === target.value) return;
      item[field] = target.value;
      if ((field === 'code' || field === 'input' || field === 'expectedOutput') && checks.has(item)) {
        const message = '内容已修改，请重新试运行。';
        if (running?.item === item) cancelRun(message);
        else showCheck(item, { kind: 'pending', message });
      }
    } else return;
    markChanged();
    preview();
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
      case 'jump-sections':
      case 'jump-examples':
        root
          .querySelector(`[data-studio-section="${target.dataset.studioAction.slice(5)}"]`)
          ?.scrollIntoView({ block: 'start' });
        break;
      case 'add-section':
        active.sections.push({ title: '', body: '' });
        markChanged();
        render();
        root
          .querySelector<HTMLInputElement>(
            `[data-section="${active.sections.length - 1}"][data-field="title"]`
          )
          ?.focus();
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
        root
          .querySelector<HTMLInputElement>(
            `[data-example="${active.examples.length - 1}"][data-field="title"]`
          )
          ?.focus();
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

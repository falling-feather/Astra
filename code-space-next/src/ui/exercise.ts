import type { CourseLanguage, Lesson } from '../content/curriculum.ts';
import { readProgress, saveProgress } from '../model/navigation.ts';
import { verifyExerciseCase } from '../model/learning.ts';
import { esc, icon } from './icons.ts';
import { mountExecution } from './execution.ts';
import { CodeEditor } from './editor.ts';
import { toast } from '../state.ts';
import { courseProgram, traceURL } from '../../starlight/program.ts';

export function mountExercise(
  root: HTMLElement,
  language: CourseLanguage,
  lesson: Lesson,
  onRecorded?: () => void
) {
  const exercise = lesson.exercise!;
  root.innerHTML = `<div class="study-panel-heading"><span class="eyebrow gold">BUILD · RUN · VERIFY</span><h2>${esc(exercise.title)}</h2><p>${esc(exercise.task)}</p><div class="exercise-constraints">${icon('info')}${esc(exercise.constraints)}</div></div><div class="exercise-hints">${exercise.hints.map((hint, i) => `<details><summary>提示 ${i + 1}</summary><p>${esc(hint)}</p></details>`).join('')}</div><div class="row spread practice-tools"><label>追踪用例 <select class="case-select" aria-label="追踪用例"><option value="-1" disabled>自定义输入</option>${exercise.cases.map((test, i) => `<option value="${i}">${i + 1} · ${esc(test.name)}</option>`).join('')}</select></label><a class="line-link" data-run-trace href="${traceURL(language, lesson, 'exercise')}">追踪我的练习 ${icon('arrow')}</a></div><div class="exercise-workspace"></div><div class="exercise-verification"><div><h3>用多组数据检验你的程序</h3><p>使用上方编辑器当前源码实际执行。统一 CRLF 和一个末尾换行，保留内部空格及行序差异。</p></div><div class="exercise-check-actions"><button class="button gold-button" data-check-exercise>${icon('check')}运行全部自测 <span>${exercise.cases.length} 组</span></button><button class="button quiet" data-stop-check hidden>${icon('stop')}停止检查</button></div><p class="exercise-status" role="status">自测检查指定用例，不代替完整正确性分析，也不检查是否使用题目建议的语法。</p><ol class="exercise-cases">${exercise.cases
    .map(
      (test, i) =>
        `<li data-case="${i}"><div class="case-heading"><b>${String(i + 1).padStart(2, '0')} · ${esc(test.name)}</b><span class="case-state">尚未检查</span><button class="text-action" data-replay-case="${i}">回放这一组 ${icon('play')}</button></div><details><summary>查看输入与预期</summary><div class="case-io"><div><small>标准输入</small><pre>${esc(test.input || '（空输入）')}</pre></div><div><small>预期输出</small><pre>${esc(test.output || '（无输出）')}</pre></div></div>${
          test.files
            ? `<div class="case-file-list"><small>初始虚拟文件</small>${Object.entries(test.files)
                .map(([name, text]) => `<b>${esc(name)}</b><pre>${esc(text || '（空文件）')}</pre>`)
                .join('')}</div>`
            : ''
        }${test.expectedFiles ? `<p>还需核对输出文件：${Object.keys(test.expectedFiles).map(esc).join('、')}</p>` : ''}</details><div class="case-result" hidden></div></li>`
    )
    .join(
      ''
    )}</ol></div><details class="reference-solution"><summary>${icon('book')}查看参考解与分析</summary><p>${esc(exercise.explanation)}</p><div class="reference-editor"></div><p class="progress-caption">参考解提供一种实现，请理解规则后再独立完成；自测结果不作为考试成绩。</p></details>`;
  const selector = root.querySelector<HTMLSelectElement>('.case-select')!;
  function syncCase() {
    selector.value = String(
      exercise.cases.findIndex(
        (c) =>
          c.input === execution.draft.input &&
          JSON.stringify(c.files ?? {}) === JSON.stringify(execution.draft.files ?? {})
      )
    );
  }
  const execution = mountExecution(root.querySelector<HTMLElement>('.exercise-workspace')!, {
    ...courseProgram(language, lesson, 'exercise'),
    onDraftChange: () => {
      syncCase();
      if (checkedSource !== undefined && execution.draft.code !== checkedSource && !checking) {
        status.textContent = '源码已修改，下方显示的是上次自测结果。请重新运行全部自测。';
        root.querySelectorAll('[data-case]').forEach((row) => row.classList.add('outdated'));
      }
    },
  });
  syncCase();
  selector.onchange = () => {
    const test = exercise.cases[Number(selector.value)];
    if (test) execution.setInput(test);
  };
  const check = root.querySelector<HTMLButtonElement>('[data-check-exercise]')!,
    stop = root.querySelector<HTMLButtonElement>('[data-stop-check]')!,
    status = root.querySelector<HTMLElement>('.exercise-status')!;
  let generation = 0,
    checking = false,
    reference: CodeEditor | undefined,
    disposed = false;
  let checkedSource: string | undefined;
  const key = `${language}:${lesson.id}`,
    saved = readProgress().checks[key]?.practice;
  const rows = [...root.querySelectorAll<HTMLElement>('[data-case]')];
  const caseLabels = {
    waiting: '等待检查',
    running: '执行中',
    passed: '通过',
    failed: '未通过',
    stopped: '已停止',
    skipped: '未执行',
  };
  function setCaseState(row: HTMLElement, state: keyof typeof caseLabels) {
    row.dataset.caseState = state;
    row.classList.toggle('passed', state === 'passed');
    row.classList.toggle('failed', state === 'failed');
    row.querySelector('.case-state')!.textContent = caseLabels[state];
  }
  function stopUnfinishedCases() {
    for (const row of rows) {
      if (row.dataset.caseState === 'running') setCaseState(row, 'stopped');
      else if (row.dataset.caseState === 'waiting') setCaseState(row, 'skipped');
    }
  }
  if (saved)
    status.textContent = `上次完整自测：${saved.passed}/${saved.total} 组通过。编辑器代码只在当前页面会话中保留，重新运行可更新记录。`;
  const checkAll = async () => {
    if (checking) return;
    if (execution.isRunning()) {
      status.textContent = '请先停止或等待当前运行，再开始全部自测。';
      return;
    }
    checking = true;
    const token = ++generation,
      source = execution.draft.code;
    check.disabled = true;
    stop.hidden = false;
    let passed = 0;
    rows.forEach((row) => {
      row.classList.remove('outdated');
      setCaseState(row, 'waiting');
      (row.querySelector('.case-result') as HTMLElement).hidden = true;
    });
    for (const [i, test] of exercise.cases.entries()) {
      if (disposed || token !== generation) break;
      if (execution.draft.code !== source) {
        status.textContent = '源码已改变，本次检查未保存。请使用同一份源码重新运行全部自测。';
        break;
      }
      status.textContent = `正在实际执行第 ${i + 1}/${exercise.cases.length} 组：${test.name}`;
      setCaseState(rows[i], 'running');
      const result = await execution.run(test);
      if (disposed || token !== generation) break;
      if (!result) {
        status.textContent = '本次检查已停止，未更新学习记录。';
        break;
      }
      if (execution.draft.code !== source) {
        status.textContent = '源码已改变，本次检查未保存。请重新运行全部自测。';
        break;
      }
      const verdict = verifyExerciseCase(test, result);
      if (verdict.passed) passed++;
      setCaseState(rows[i], verdict.passed ? 'passed' : 'failed');
      const detail = rows[i].querySelector<HTMLElement>('.case-result')!;
      detail.hidden = verdict.passed;
      if (!verdict.passed)
        detail.innerHTML = `${result.error ? `<pre>${esc(result.error)}</pre>` : `<b>实际输出</b><pre>${esc(result.stdout || '（无输出）')}</pre>`}${verdict.missingFiles.length ? `<p>文件内容不符或未生成：${verdict.missingFiles.map(esc).join('、')}</p>` : ''}`;
      if (i === exercise.cases.length - 1) {
        checkedSource = source;
        status.textContent = `自测完成：${passed}/${exercise.cases.length} 组通过。${passed === exercise.cases.length ? '再结合题目要求检查实现与边界。' : '展开未通过用例，核对输入、输出和诊断。'}`;
        const progress = readProgress();
        progress.checks[key] = {
          ...progress.checks[key],
          practice: {
            exercise: exercise.id,
            revision: exercise.revision,
            passed,
            total: exercise.cases.length,
          },
        };
        if (!saveProgress(progress)) toast('自测已完成，但浏览器未能保存记录。');
        onRecorded?.();
      }
    }
    if (!disposed && token === generation) {
      stopUnfinishedCases();
      checking = false;
      check.disabled = false;
      stop.hidden = true;
    }
  };
  const stopAll = () => {
    generation++;
    checking = false;
    execution.stop();
    stopUnfinishedCases();
    check.disabled = false;
    stop.hidden = true;
    status.textContent = '已停止检查，本次未完成的自测不会覆盖上次记录。';
  };
  const replay = async (event: Event) => {
    const button = (event.target as Element).closest<HTMLElement>('[data-replay-case]');
    if (!button) return;
    if (checking || execution.isRunning()) {
      toast('请等待或停止当前执行，再回放指定用例。');
      return;
    }
    const index = Number(button.dataset.replayCase),
      sample = exercise.cases[index];
    if (!sample) return;
    status.textContent = `正在回放“${sample.name}”；这次单组运行不会更新完整自测记录。`;
    execution.setInput(sample);
    const replayed = await execution.run();
    syncCase();
    if (disposed) return;
    status.textContent = replayed
      ? `已运行“${sample.name}”。在上方时间轴检查当前源码的状态变化。`
      : '本组回放已停止。';
    if (replayed) root.querySelector('.exercise-workspace')?.scrollIntoView({ block: 'start' });
  };
  const solution = root.querySelector<HTMLDetailsElement>('.reference-solution')!;
  const reveal = () => {
    if (solution.open && !reference)
      reference = new CodeEditor(
        root.querySelector<HTMLElement>('.reference-editor')!,
        language,
        exercise.solution,
        { readonly: true, label: '参考解代码' }
      );
  };
  check.addEventListener('click', checkAll);
  stop.addEventListener('click', stopAll);
  solution.addEventListener('toggle', reveal);
  root.addEventListener('click', replay);
  return () => {
    disposed = true;
    generation++;
    execution.dispose();
    reference?.destroy();
    check.removeEventListener('click', checkAll);
    stop.removeEventListener('click', stopAll);
    solution.removeEventListener('toggle', reveal);
    root.removeEventListener('click', replay);
  };
}

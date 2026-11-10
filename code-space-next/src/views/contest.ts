import { contestTopics, defaultContestRaw } from '../content/contest.ts';
import { parseContestInput, type RawInput } from '../contest/input.ts';
import { solveContest } from '../contest/solve.ts';
import { contestCode } from '../contest/code.ts';
import type { ContestId } from '../contest/types.ts';
import { mountAlgorithmDrawer } from '../ui/algorithm-navigation.ts';
import { directoryControls } from '../ui/directory-drawer.ts';
import { ContestScene } from '../ui/contest-scene.ts';
import { mountStudyPanel, sourceFooter } from '../ui/study-panel.ts';
import { breadcrumb } from './shared.ts';
import { esc, icon } from '../ui/icons.ts';

// Only applied example parameters survive navigation; student code is not stored here.
const appliedExamples = new Map<ContestId, RawInput>();

export function mountContest(root: HTMLElement, id: ContestId) {
  const topic = contestTopics[id];
  let raw = { ...(appliedExamples.get(id) || defaultContestRaw(id)) };
  let input = parseContestInput(id, raw);
  let result = solveContest(id, input);
  let index = 0,
    playing = false,
    timer: ReturnType<typeof setTimeout> | undefined;
  let prediction = '',
    disposed = false;
  const compareId = id === 'dfs' ? 'bfs' : id === 'bfs' ? 'dfs' : undefined;
  root.innerHTML = `<div class="algorithm-shell contest-shell page-enter">
    <section class="algorithm-main contest-main">
      <div class="algorithm-page-heading"><div class="content-navigation-row">${breadcrumb(['算法空间', topic.group])}<div class="content-navigation-actions">${directoryControls('#/algorithms', '返回算法目录', '快速切换算法')}<button class="button quiet small" data-contest-action="study">${icon('book')}学习笔记</button></div></div><div class="contest-topic-meta"><span>${topic.group}</span><span>${topic.level}</span><span>可交互实验</span></div><h1>${topic.name}</h1><p>${topic.title}</p><p class="contest-prerequisite"><span>建议先了解</span> ${esc(topic.prerequisite)}</p></div>
      <div class="contest-task"><div><span class="eyebrow gold">本次要解决的问题</span><p>${esc(topic.problem || topic.overview)}</p></div><button class="button quiet small" data-contest-action="input">${icon('array')}编辑输入</button></div>
      ${compareId ? `<div class="contest-comparison">${icon('compare')}<span>换一种搜索策略，保留当前的图、起点和目标。</span><button data-contest-action="compare">用同一张图看 ${compareId.toUpperCase()}${icon('arrow')}</button></div>` : ''}
      <section class="contest-workbench" aria-label="${esc(topic.name)}的逐步可视化">
        <header class="contest-stage-heading"><span><i class="pulse-dot"></i>实际步骤 · 可自由回放</span><span class="contest-stage-count"></span></header>
        <div class="contest-player"><div class="contest-transport"><button class="button quiet small icon-button" data-contest-action="reset" aria-label="回到开始">${icon('reset')}</button><button class="button quiet small icon-button" data-contest-action="previous" aria-label="上一步">${icon('previous')}</button><button class="button primary small" data-contest-action="play"></button><button class="button quiet small icon-button" data-contest-action="next" aria-label="下一步">${icon('next')}</button><button class="button quiet small" data-contest-action="end">查看结果${icon('next')}</button><label class="contest-speed-label">速度<select class="contest-speed" aria-label="播放速度"><option value="1300">慢速</option><option value="800" selected>标准</option><option value="350">快速</option></select></label></div><label class="contest-seek-label"><span>步骤进度</span><input class="contest-seek" type="range" min="0" max="${result.frames.length - 1}" value="0" aria-label="算法步骤"><output class="contest-step-number"></output></label><div class="contest-milestones"></div></div>
        <div class="contest-scene"></div>
      </section>
      <div class="contest-case-strip"><div><span class="eyebrow">边界与对照</span><h3>换一个案例，再验证一次。</h3></div><button class="button quiet small" data-contest-action="default">默认输入</button>${topic.examples.map((example, i) => `<button class="button quiet small" data-contest-example="${i}">${esc(example.title)}${icon('arrow')}</button>`).join('')}</div>
      <div class="algorithm-study"></div>${sourceFooter(topic.source)}
    </section>
    <aside class="contest-inspector"><div class="contest-inspector-heading">${icon('spark')}这一步发生了什么</div><div class="contest-current-step" role="status" aria-live="polite"></div><div class="contest-prediction"></div><div class="contest-final-result" hidden></div><div class="contest-inspector-note">画布中的颜色、数值与关系来自当前算法快照。拖动进度可检查每一步。</div></aside>
    <dialog class="contest-input-dialog" aria-labelledby="contest-input-title"><form class="contest-input-editor" novalidate><header><div><span class="eyebrow gold">修改实验参数</span><h2 id="contest-input-title">${topic.name}</h2></div><button type="button" class="button quiet small icon-button" data-contest-action="cancel-input" aria-label="关闭输入编辑">${icon('close')}</button></header><p>应用后从第一步重新演示。下方完整代码也会使用本次输入。</p><div class="contest-input-fields">${topic.fields.map((field) => `<label class="contest-input-field ${field.type === 'textarea' ? 'wide' : ''}" for="contest-input-${field.key}"><span>${esc(field.label)}</span>${field.type === 'textarea' ? `<textarea id="contest-input-${field.key}" name="${field.key}" rows="5" spellcheck="false" maxlength="1500"></textarea>` : field.type === 'select' ? `<select id="contest-input-${field.key}" name="${field.key}">${field.options!.map((option) => `<option value="${option.value}">${esc(option.label)}</option>`).join('')}</select>` : `<input id="contest-input-${field.key}" name="${field.key}" type="${field.type}" maxlength="400" ${field.type === 'number' ? 'step="1"' : ''}>`}${field.hint ? `<small>${esc(field.hint)}</small>` : ''}</label>`).join('')}</div><div class="contest-input-error" role="alert"></div><footer><button type="button" class="button quiet" data-contest-action="cancel-input">取消</button><button type="submit" class="button primary">应用并演示${icon('play')}</button></footer></form></dialog>
  </div>`;
  const $ = <T extends HTMLElement = HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const unbindNavigation = mountAlgorithmDrawer(root, id);
  const scene = new ContestScene($('.contest-scene'));
  const dialog = $<HTMLDialogElement>('.contest-input-dialog');
  const study = mountStudyPanel(
    $('.algorithm-study'),
    {
      ...topic,
      experiment: topic.examples[0],
      codeCaption: '模板包含完整入口及当前已应用的参数，可复制到本地或在线评测环境运行。',
    },
    () => [
      {
        id: 'cpp',
        label: 'C++',
        language: 'c',
        code: contestCode(id, 'cpp', input),
        caption:
          '使用 C++14 起的标准库语法。浏览器程序追踪目前不支持完整 C++ STL；这里展示算法模型的独立实现。',
      },
      {
        id: 'python',
        label: 'Python 3',
        language: 'python',
        code: contestCode(id, 'python', input),
        caption: '使用 Python 3 标准库，输出与本次演示对应。',
      },
    ],
    () => apply({ ...defaultContestRaw(id), ...topic.examples[0].fields })
  );

  function stop() {
    clearTimeout(timer);
    timer = undefined;
    playing = false;
  }
  function paint() {
    const frame = result.frames[index];
    scene.paint(frame, index > 0 ? result.frames[index - 1] : undefined);
    $('.contest-stage-count').textContent = `${index + 1} / ${result.frames.length}`;
    $('.contest-step-number').textContent = `${index + 1} / ${result.frames.length}`;
    const seek = $<HTMLInputElement>('.contest-seek');
    seek.max = String(result.frames.length - 1);
    seek.value = String(index);
    const play = $<HTMLButtonElement>('[data-contest-action="play"]');
    play.innerHTML = `${icon(playing ? 'pause' : 'play')}${playing ? '暂停' : index === result.frames.length - 1 ? '重播' : '播放'}`;
    play.setAttribute('aria-pressed', String(playing));
    $<HTMLButtonElement>('[data-contest-action="previous"]').disabled = index === 0;
    $<HTMLButtonElement>('[data-contest-action="next"]').disabled = index === result.frames.length - 1;
    $('.contest-current-step').innerHTML =
      `<span class="contest-step-kicker">STEP ${String(index + 1).padStart(2, '0')}</span><h2>${esc(frame.title)}</h2><p>${esc(frame.explanation)}</p><dl class="contest-metrics">${frame.metrics.map((metric) => `<div><dt>${esc(metric.label)}</dt><dd>${esc(metric.value)}</dd></div>`).join('')}</dl>`;
    $('.contest-prediction').innerHTML = frame.prediction
      ? `<div class="eyebrow gold">先想一步</div><h3>${esc(frame.prediction.question)}</h3><div>${frame.prediction.choices.map((choice) => `<button data-contest-predict="${esc(choice.id)}" class="${prediction === choice.id ? 'selected' : ''}">${esc(choice.label)}</button>`).join('')}</div>${prediction ? `<p role="status">${prediction === frame.prediction.answer ? '判断正确。继续一步，观察变化。' : '再想一想，可以回看当前的边、状态与边界。'}</p>` : ''}`
      : '';
    const final = $('.contest-final-result');
    final.hidden = index !== result.frames.length - 1;
    if (!final.hidden)
      final.innerHTML = `<span class="eyebrow">本次结果</span><pre>${esc(result.output)}</pre><p>${esc(result.summary)}</p>`;
    $('.contest-milestones').innerHTML = result.frames
      .map((f, i) => ({ f, i }))
      .filter(
        ({ f, i }) => i === 0 || i === result.frames.length - 1 || f.phase !== result.frames[i - 1].phase
      )
      .filter(
        (_, i, all) =>
          i === 0 || i === all.length - 1 || all.length <= 8 || i % Math.ceil(all.length / 6) === 0
      )
      .map(
        ({ f, i }) =>
          `<button data-contest-step="${i}" class="${index === i ? 'selected' : ''}" title="步骤 ${i + 1}">${esc(f.title)}</button>`
      )
      .join('');
  }
  function move(next: number) {
    index = Math.max(0, Math.min(result.frames.length - 1, next));
    prediction = '';
    paint();
  }
  function schedule() {
    timer = setTimeout(
      () => {
        if (disposed || !playing) return;
        if (index >= result.frames.length - 1) {
          stop();
          paint();
          return;
        }
        move(index + 1);
        if (index === result.frames.length - 1) {
          stop();
          paint();
        } else schedule();
      },
      Number($<HTMLSelectElement>('.contest-speed').value)
    );
  }
  function apply(next: RawInput) {
    const parsed = parseContestInput(id, next),
      solved = solveContest(id, parsed);
    stop();
    raw = { ...next };
    input = parsed;
    result = solved;
    appliedExamples.set(id, raw);
    index = 0;
    prediction = '';
    study.updateData();
    paint();
  }
  function openInput() {
    stop();
    paint();
    $('.contest-input-error').textContent = '';
    for (const field of topic.fields)
      $<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(`[name="${field.key}"]`).value =
        raw[field.key] || '';
    dialog.showModal();
  }
  const click = (event: Event) => {
    const element = (event.target as Element).closest<HTMLElement>('button');
    if (!element || element.closest('.algorithm-study')) return;
    if (element.dataset.contestExample !== undefined) {
      apply({ ...defaultContestRaw(id), ...topic.examples[Number(element.dataset.contestExample)].fields });
      return;
    }
    if (element.dataset.contestStep !== undefined) {
      stop();
      move(Number(element.dataset.contestStep));
      return;
    }
    if (element.dataset.contestPredict !== undefined) {
      prediction = element.dataset.contestPredict;
      paint();
      root.querySelector<HTMLButtonElement>(`[data-contest-predict="${prediction}"]`)?.focus();
      return;
    }
    switch (element.dataset.contestAction) {
      case 'input':
        openInput();
        break;
      case 'cancel-input':
        dialog.close();
        break;
      case 'reset':
        stop();
        move(0);
        break;
      case 'previous':
        stop();
        move(index - 1);
        break;
      case 'next':
        stop();
        move(index + 1);
        break;
      case 'end':
        stop();
        move(result.frames.length - 1);
        break;
      case 'default':
        apply(defaultContestRaw(id));
        break;
      case 'study':
        stop();
        paint();
        study.showOverview();
        break;
      case 'compare':
        if (compareId) {
          appliedExamples.set(compareId, { ...raw });
          location.hash = `#/algorithms/${compareId}`;
        }
        break;
      case 'play':
        if (playing) stop();
        else {
          if (index === result.frames.length - 1) move(0);
          playing = true;
          schedule();
        }
        paint();
        break;
    }
  };
  const submit = (event: Event) => {
    if (!(event.target as Element).matches('.contest-input-editor')) return;
    event.preventDefault();
    const next = Object.fromEntries(
      topic.fields.map((field) => [
        field.key,
        $<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(`[name="${field.key}"]`).value,
      ])
    );
    try {
      apply(next);
      dialog.close();
    } catch (error) {
      $('.contest-input-error').textContent =
        error instanceof Error ? error.message : '输入未能处理，请检查参数。';
    }
  };
  const seek = () => {
    stop();
    move(Number($<HTMLInputElement>('.contest-seek').value));
  };
  const speed = () => {
    if (playing) {
      clearTimeout(timer);
      schedule();
    }
  };
  const visibility = () => {
    if (document.hidden) {
      stop();
      paint();
    }
  };
  const keyboard = (event: KeyboardEvent) => {
    if (
      dialog.open ||
      (event.target as Element).closest('.directory-drawer') ||
      !['ArrowLeft', 'ArrowRight', ' '].includes(event.key) ||
      (event.target as Element).closest('button,a,input,textarea,select,.cm-editor')
    )
      return;
    if (!(event.target as Element).closest('.contest-workbench')) return;
    event.preventDefault();
    if (event.key === ' ') $<HTMLButtonElement>('[data-contest-action="play"]').click();
    else {
      stop();
      move(index + (event.key === 'ArrowRight' ? 1 : -1));
    }
  };
  $('.contest-workbench').tabIndex = 0;
  root.addEventListener('click', click);
  root.addEventListener('submit', submit);
  root.addEventListener('keydown', keyboard);
  $('.contest-seek').addEventListener('input', seek);
  $('.contest-speed').addEventListener('change', speed);
  document.addEventListener('visibilitychange', visibility);
  paint();
  return () => {
    disposed = true;
    stop();
    if (dialog.open) dialog.close();
    scene.dispose();
    study.dispose();
    unbindNavigation();
    root.removeEventListener('click', click);
    root.removeEventListener('submit', submit);
    root.removeEventListener('keydown', keyboard);
    $('.contest-seek').removeEventListener('input', seek);
    $('.contest-speed').removeEventListener('change', speed);
    document.removeEventListener('visibilitychange', visibility);
  };
}

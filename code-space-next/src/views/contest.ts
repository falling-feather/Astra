import { contestTopics, defaultContestRaw } from '../content/contest.ts';
import { parseContestInput, type RawInput } from '../contest/input.ts';
import { solveContest } from '../contest/solve.ts';
import { contestCode } from '../contest/code.ts';
import type { ContestId } from '../contest/types.ts';
import { mountAlgorithmDrawer } from '../ui/algorithm-navigation.ts';
import { directoryControls } from '../ui/directory-drawer.ts';
import { toggleLink, cellFrames } from '../model/atlas.ts';
import { predict } from '../../starlight/model.ts';
import { toast } from '../state.ts';
import { ContestScene, type Plot } from '../ui/contest-scene.ts';
import { mountStudyPanel, sourceFooter } from '../ui/study-panel.ts';
import { breadcrumb } from './shared.ts';
import { esc, icon } from '../ui/icons.ts';

// DFS 和 BFS 共用同一张图，包括顶点的位置。
const walkPlot: Plot = new Map();
const appliedExamples = new Map<ContestId, RawInput>();

export function mountContest(root: HTMLElement, id: ContestId) {
  const topic = contestTopics[id];
  let raw = { ...(appliedExamples.get(id) || defaultContestRaw(id)) };
  let input = parseContestInput(id, raw);
  let result = solveContest(id, input);
  // 背包从最后一个可回看的单元打开，直接展示整张表及其转移来源。
  const openingStep = () => (id === 'knapsack' ? Math.max(0, result.frames.length - 2) : 0);
  let index = openingStep(),
    playing = false,
    timer: ReturnType<typeof setTimeout> | undefined;
  let prediction = '',
    disposed = false;
  const compareId = id === 'dfs' ? 'bfs' : id === 'bfs' ? 'dfs' : undefined;
  const answers = new Map<number, string>();
  let guided = false,
    editing = false,
    pending: number | undefined;
  let cells = cellFrames(result.frames);
  const modes = `<div class="study-modes" role="group" aria-label="学习方式"><button data-contest-action="free">自由探索</button><button data-contest-action="guide">先想一步</button></div>`;
  const interactive = compareId
    ? `<div class="chart-controls row"><button class="line-link" data-contest-action="edge">修改连线</button><span class="chart-command"></span><button class="line-link" data-contest-action="compare" title="保留顶点、连线与起点">用同一张图看 ${compareId.toUpperCase()}${icon('arrow')}</button></div>`
    : id === 'knapsack'
      ? `<div class="chart-controls row"><label>背包容量 <output></output> <input type="range" min="1" max="16" aria-label="背包容量" class="chart-capacity"></label><span>点表格中的数，回看它的来源。</span></div>`
      : '';
  root.innerHTML = `<div class="algorithm-shell contest-shell page-enter">
    <section class="algorithm-main contest-main">
      <div class="algorithm-page-heading"><div class="content-navigation-row">${breadcrumb(['算法空间', topic.group])}<div class="content-navigation-actions">${directoryControls('#/algorithms', '返回算法目录', '快速切换算法')}<button class="button quiet small" data-contest-action="study">${icon('book')}学习笔记</button></div></div>
        <div class="topic-headline row spread"><h1>${esc(topic.name)}</h1><div class="topic-tools row">${modes}<button class="button quiet small" data-contest-action="input">${icon('array')}编辑输入</button></div></div>
      </div>
      <section class="contest-workbench" aria-label="${esc(topic.name)}的逐步可视化">
        <div class="contest-player"><div class="contest-transport"><button class="button quiet small icon-button" data-contest-action="reset" aria-label="回到开始">${icon('reset')}</button><button class="button quiet small icon-button" data-contest-action="previous" aria-label="上一步">${icon('previous')}</button><button class="button primary small" data-contest-action="play"></button><button class="button quiet small icon-button" data-contest-action="next" aria-label="下一步">${icon('next')}</button><button class="button quiet small" data-contest-action="end">查看结果${icon('next')}</button><label class="contest-speed-label"><span>速度</span><select class="contest-speed" aria-label="播放速度"><option value="1300">慢速</option><option value="800" selected>标准</option><option value="350">快速</option></select></label></div><label class="contest-seek-label"><span>步骤进度</span><input class="contest-seek" type="range" min="0" max="${result.frames.length - 1}" value="0" aria-label="算法步骤"><output class="contest-step-number"></output></label></div>
        ${interactive}<div class="contest-scene"></div>
        <div class="contest-milestones" role="group" aria-label="快速跳到关键步骤"></div>
      </section>
      <details class="topic-primer"><summary>${esc(topic.title)}</summary><p>${esc(topic.problem || topic.overview)}</p><p>${esc(topic.level)}　建议先了解 ${esc(topic.prerequisite)}</p></details>
      <div class="contest-case-strip"><div><span class="eyebrow">边界与对照</span><h3>换一个案例，再验证一次。</h3></div><button class="button quiet small" data-contest-action="default">默认输入</button>${topic.examples.map((example, i) => `<button class="button quiet small" data-contest-example="${i}">${esc(example.title)}${icon('arrow')}</button>`).join('')}</div>
      <div class="algorithm-study"></div>${sourceFooter(topic.source)}
    </section>
    <aside class="contest-inspector"><div class="contest-inspector-heading">${icon('spark')}这一步发生了什么</div><div class="contest-current-step" role="status" aria-live="polite"></div><div class="contest-prediction"></div><div class="contest-final-result" hidden></div><div class="contest-inspector-note">画布中的颜色、数值与关系来自当前算法快照。拖动进度可检查每一步。</div></aside>
    <dialog class="contest-input-dialog" aria-labelledby="contest-input-title"><form class="contest-input-editor" novalidate><header><div><span class="eyebrow gold">修改实验参数</span><h2 id="contest-input-title">${topic.name}</h2></div><button type="button" class="button quiet small icon-button" data-contest-action="cancel-input" aria-label="关闭输入编辑">${icon('close')}</button></header><p>应用后更新演示和下方完整代码。</p><div class="contest-input-fields">${topic.fields.map((field) => `<label class="contest-input-field ${field.type === 'textarea' ? 'wide' : ''}" for="contest-input-${field.key}"><span>${esc(field.label)}</span>${field.type === 'textarea' ? `<textarea id="contest-input-${field.key}" name="${field.key}" rows="5" spellcheck="false" maxlength="1500"></textarea>` : field.type === 'select' ? `<select id="contest-input-${field.key}" name="${field.key}">${field.options!.map((option) => `<option value="${option.value}">${esc(option.label)}</option>`).join('')}</select>` : `<input id="contest-input-${field.key}" name="${field.key}" type="${field.type}" maxlength="400" ${field.type === 'number' ? 'step="1"' : ''}>`}${field.hint ? `<small>${esc(field.hint)}</small>` : ''}</label>`).join('')}</div><div class="contest-input-error" role="alert"></div><footer><button type="button" class="button quiet" data-contest-action="cancel-input">取消</button><button type="submit" class="button primary">应用并演示${icon('play')}</button></footer></form></dialog>
  </div>`;
  const $ = <T extends HTMLElement = HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const unbindNavigation = mountAlgorithmDrawer(root, id);
  const scene = new ContestScene($('.contest-scene'), {
    positions: walkPlot,
    pause() {
      stop();
      paint();
    },
    pick: compareId ? pickPoint : undefined,
    seekCell:
      id === 'knapsack'
        ? (key) => {
            const at = cells.get(key);
            if (at !== undefined) {
              stop();
              move(at);
            }
          }
        : undefined,
  });
  function pickPoint(node: number) {
    if (input.kind !== 'graph' || !compareId) return;
    if (!editing) {
      apply({ ...raw, start: String(node) });
      return;
    }
    if (pending === undefined) {
      pending = node;
      paint();
      return;
    }
    const from = pending;
    pending = undefined;
    if (from === node) {
      paint();
      return;
    }
    try {
      apply({ ...raw, edges: toggleLink(input, from, node) });
    } catch (error) {
      toast((error as Error).message);
      paint();
    }
  }
  const capacity = root.querySelector<HTMLInputElement>('.chart-capacity');
  if (capacity)
    capacity.oninput = () => {
      apply({ ...raw, capacity: capacity.value });
    };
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
  function replayFromStart() {
    return index === result.frames.length - 1 || (id === 'knapsack' && index === openingStep() && !guided);
  }
  function paint() {
    const current = result.frames[index];
    const asking = guided && !!current.prediction && !prediction;
    const prior = result.frames[index - 1];
    const frame = predict(current, guided, prediction || undefined);
    // 题目所在帧已标出待判断的边或元素，保留提示，只隐去推导与答案。
    if (asking) stop();
    $('.study-modes').hidden = !result.frames.some((f) => f.prediction);
    $('[data-contest-action="free"]').setAttribute('aria-pressed', String(!guided));
    $('[data-contest-action="guide"]').setAttribute('aria-pressed', String(guided));
    scene.paint(frame, prior);
    if (input.kind === 'graph' && compareId) {
      const start = input.start;
      $('[data-contest-action="edge"]').textContent = editing ? '完成连线' : '修改连线';
      $('.chart-command').textContent = editing
        ? pending === undefined
          ? '依次选两个顶点，添加或移除一条边'
          : `已选 ${pending}，请选择另一端。再点一次可取消。`
        : `起点 ${start}　点选更换起点，拖动调整位置`;
      root.querySelectorAll<SVGGElement>('[data-point]').forEach((node) => {
        node.classList.toggle('origin', node.dataset.point === 'n' + start);
        node.classList.toggle('pending', node.dataset.point === 'n' + pending);
      });
    }
    if (capacity && input.kind === 'knapsack') {
      capacity.value = String(input.capacity);
      $('.chart-controls output').textContent = capacity.value;
    }
    $('.contest-step-number').textContent = `${index + 1} / ${result.frames.length}`;
    const seek = $<HTMLInputElement>('.contest-seek');
    seek.max = String(result.frames.length - 1);
    seek.value = String(index);
    const play = $<HTMLButtonElement>('[data-contest-action="play"]');
    play.innerHTML = `${icon(playing ? 'pause' : 'play')}${playing ? '暂停' : index === result.frames.length - 1 ? '重播' : replayFromStart() ? '从头播放' : '播放'}`;
    play.setAttribute('aria-pressed', String(playing));
    play.disabled = asking;
    $<HTMLButtonElement>('[data-contest-action="previous"]').disabled = index === 0;
    $<HTMLButtonElement>('[data-contest-action="next"]').disabled = index === result.frames.length - 1;
    $('.contest-current-step').innerHTML =
      `<span class="contest-step-kicker">STEP ${String(index + 1).padStart(2, '0')}</span><h2>${esc(frame.title)}</h2><p>${esc(frame.explanation)}</p><dl class="contest-metrics">${frame.metrics.map((metric) => `<div><dt>${esc(metric.label)}</dt><dd>${esc(metric.value)}</dd></div>`).join('')}</dl>`;
    $('.contest-prediction').innerHTML =
      guided && frame.prediction
        ? `<div class="eyebrow gold">先想一步</div><span class="prediction-subject">${esc(frame.title)}</span><h3>${esc(frame.prediction.question)}</h3><div>${frame.prediction.choices.map((choice) => `<button data-contest-predict="${esc(choice.id)}" class="${prediction === choice.id ? 'selected' : ''}">${esc(choice.label)}</button>`).join('')}</div>${prediction ? `<p role="status">${prediction === frame.prediction.answer ? '判断正确。继续一步，观察变化。' : '再想一想，可以回看当前的边、状态与边界。'}</p>` : ''}`
        : '';
    const final = $('.contest-final-result');
    final.hidden = asking || index !== result.frames.length - 1;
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
          `<button data-contest-step="${i}" class="${index === i ? 'selected' : ''}" title="步骤 ${i + 1}">${guided && f.prediction && !answers.has(i) ? `第 ${i + 1} 步` : asking && i === result.frames.length - 1 ? '查看结果' : esc(f.title)}</button>`
      )
      .join('');
  }
  function move(next: number) {
    index = Math.max(0, Math.min(result.frames.length - 1, next));
    prediction = answers.get(index) ?? '';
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
        if (!playing) return;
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
    cells = cellFrames(result.frames);
    pending = undefined;
    answers.clear();
    appliedExamples.set(id, raw);
    if (compareId) appliedExamples.set(compareId, { ...raw });
    study.updateData();
    move(
      guided
        ? Math.max(
            0,
            result.frames.findIndex((f) => f.prediction)
          )
        : openingStep()
    );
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
      if (compareId) walkPlot.clear();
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
      answers.set(index, prediction);
      paint();
      root.querySelector<HTMLButtonElement>(`[data-contest-predict="${prediction}"]`)?.focus();
      return;
    }
    switch (element.dataset.contestAction) {
      case 'free':
      case 'guide': {
        stop();
        guided = element.dataset.contestAction === 'guide';
        if (guided) {
          let at = result.frames.findIndex((f, i) => i >= index && f.prediction && !answers.has(i));
          if (at < 0) {
            answers.clear();
            at = result.frames.findIndex((f) => f.prediction);
          }
          move(Math.max(at, 0));
        } else paint();
        break;
      }
      case 'edge':
        stop();
        editing = !editing;
        pending = undefined;
        paint();
        break;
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
        if (compareId) {
          walkPlot.clear();
          editing = false;
        }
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
          if (replayFromStart()) move(0);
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

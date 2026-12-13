import { createAlgorithm, parseValues } from '../model/algorithms.ts';
import { algorithmTopics } from '../content/algorithms.ts';
import { type AlgorithmFrame, type AlgorithmId } from '../types.ts';
import { icon, esc } from '../ui/icons.ts';
import { mountAlgorithmDrawer } from '../ui/algorithm-navigation.ts';
import { directoryControls } from '../ui/directory-drawer.ts';
import { breadcrumb } from './shared.ts';
import { CodeEditor } from '../ui/editor.ts';
import { mountAlgorithmStudy, algorithmSourceFooter } from '../ui/algorithm-study.ts';

const phaseNames: Record<AlgorithmFrame['phase'], string> = {
  start: '准备数据',
  compare: '比较',
  swap: '交换',
  move: '移动',
  range: '缩小范围',
  found: '命中',
  divide: '确定有序段',
  write: '填入临时区',
  merge: '写回原数组',
  choose: '确定候选',
  end: '结束',
};
export function mountAlgorithms(root: HTMLElement, id: AlgorithmId) {
  const topic = algorithmTopics[id],
    search = topic.family === 'search';
  let values = topic.requiresSorted
    ? [1, 2, 5, 6, 8, 11, 13]
    : id === 'merge'
      ? [7, 2, 5, 2, 1, 6, 3]
      : [5, 2, 8, 1, 6];
  let target = 6,
    frames = createAlgorithm(id, values, target),
    index = 0,
    playing = false,
    timer: ReturnType<typeof setTimeout> | undefined;
  let tab = 'principle',
    feedback = '',
    showOrigins = false;
  let editor: CodeEditor | undefined;
  root.innerHTML = `<div class="algorithm-shell page-enter">
  <section class="algorithm-main"><div class="algorithm-page-heading"><div class="content-navigation-row">${breadcrumb(['算法空间', topic.group])}<div class="content-navigation-actions">${directoryControls('#/algorithms', '返回算法目录', '快速切换算法')}<button class="button quiet small" data-action="study">${icon('book')}学习笔记</button></div></div><div class="topic-headline row spread"><h1>${esc(topic.name)}</h1><span>${esc(topic.title)}</span></div></div>
  <details class="algorithm-parameters"><summary>${icon('array')}编辑输入与案例</summary><form class="algorithm-input-form"><label for="algorithm-data">数据序列</label><textarea id="algorithm-data" rows="2" maxlength="160" spellcheck="false">${values.join(', ')}</textarea>${search ? '<label for="search-target">查找目标</label><input id="search-target" type="number" min="-999" max="999" value="6" required>' : ''}<p>${topic.requiresSorted ? '二分查找使用升序数据。' : '2—20 个整数，可含负数和重复值。'}</p><div class="algorithm-error" role="alert"></div><button class="button quiet" type="submit">${icon('reset')}重新演示</button></form><div class="algorithm-samples"><span>从典型情况开始</span><button data-sample="experiment">${topic.experiment.title}${icon('arrow')}</button><button data-sample="reverse">${topic.requiresSorted ? '较长的有序数组' : '倒序数组'}${icon('arrow')}</button><button data-sample="repeat">含有重复值${icon('arrow')}</button></div></details>
  <div class="algorithm-dock"><div class="step-buttons"><button class="button small" data-action="previous">${icon('previous')}上一步</button><button class="button small gold-button" data-action="play">${icon('play')}播放</button><button class="button small" data-action="next">下一步${icon('next')}</button></div><div class="seek-area"><div class="seek-description"><span>过程时间轴</span><span class="algo-step-count"></span></div><input type="range" class="algorithm-seek" aria-label="算法步骤" min="0" value="0" max="${frames.length - 1}"></div><select class="algorithm-speed" aria-label="算法播放速度"><option value="0.5">0.5×</option><option value="1" selected>1×</option><option value="2">2×</option></select></div>
  <section class="algorithm-stage-pane"><div class="stage-caption"><span class="round-caption"></span><div class="stage-settings"><button class="origin-toggle" data-action="origins" aria-pressed="false">原始位置</button><span class="phase-indicator"></span></div></div><div class="chart-scroll"><div class="algorithm-stage" role="group" aria-label="算法数据与当前操作"><div class="stage-baseline"></div><div class="bars"></div><div class="stage-arrows"></div><div class="comparison-callout"></div></div></div><div class="stage-index-caption">${search ? '标亮区间仍可能包含目标，灰色位置已被排除。' : '下标从 0 开始；原始位置可以帮助观察相等元素的先后顺序。'}</div><div class="merge-buffer" hidden></div><div class="next-preview"></div></section>
  <details class="topic-primer"><summary>${esc(topic.name)}的原理</summary><p>${esc(topic.overview)}</p></details>
  <div class="algorithm-study"></div>${algorithmSourceFooter(id)}</section>
  <aside class="algorithm-inspector"><div class="algorithm-inspector-tabs"><button data-algo-tab="principle" class="selected">当前步骤</button><button data-algo-tab="code">关键逻辑</button><button data-algo-tab="exercise">预测</button></div><div class="algorithm-explanation"></div><div class="algorithm-counters"><div><span>比较</span><b class="comparison-count">0</b><small>次</small></div><div><span>${topic.counter.label}</span><b class="secondary-count">0</b><small>${topic.counter.field === 'writes' ? '项' : id === 'linear' ? '个' : '次'}</small></div></div><div class="algorithm-code" hidden></div><div class="prediction-box"></div><div class="algorithm-bottom-note">${icon('info')}先看过程，再解释为什么。<p>定义、性质、完整代码与自测位于下方学习笔记。</p><a href="${topic.source.url}" target="_blank" rel="noopener noreferrer">OI Wiki · ${topic.source.title}${icon('arrow')}</a></div></aside></div>`;
  const $ = <T extends HTMLElement = HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  function stop() {
    playing = false;
    clearTimeout(timer);
    timer = undefined;
  }
  function makeBars() {
    $('.algorithm-stage').style.minWidth = 52 * values.length + 'px';
    $('.bars').innerHTML = values
      .map(
        (v, i) =>
          `<button class="bar-item" data-bar-id="${i}" title="原始位置 ${i}，数值 ${v}"><span class="bar-pillar"><b>${v}</b></span><span class="bar-marker"></span><span class="bar-index">[${i}]</span><span class="bar-origin">原[${i}]</span></button>`
      )
      .join('');
  }
  function paint() {
    const f = frames[index];
    const showQuestion = tab === 'exercise';
    const asking = showQuestion && !!f.prediction && !feedback;
    if (asking) stop();
    $('.algorithm-inspector').classList.toggle('is-predicting', showQuestion);
    const negative = values.some((n) => n < 0),
      baseline = negative ? 166 : 260,
      max = Math.max(...values.map(Math.abs), 1),
      scale = (negative ? 100 : 184) / max;
    $('.stage-baseline').style.top = baseline + 'px';
    $('.algorithm-stage').classList.toggle('show-origins', showOrigins);
    root.querySelectorAll<HTMLElement>('[data-bar-id]').forEach((bar) => {
      const position = f.ids.indexOf(Number(bar.dataset.barId)),
        value = f.values[position],
        pillar = bar.querySelector<HTMLElement>('.bar-pillar')!;
      bar.style.left = `${((position + 0.5) * 100) / values.length}%`;
      bar.style.width = `${Math.min(68, 78 / values.length)}%`;
      const height = Math.max(10, Math.abs(value) * scale);
      pillar.style.height = height + 'px';
      pillar.style.top = (value < 0 ? baseline : baseline - height) + 'px';
      bar.classList.toggle('active', f.active.includes(position));
      bar.classList.toggle('secondary', f.active.indexOf(position) === 1);
      bar.classList.toggle('settled', f.settled.includes(position));
      bar.classList.toggle('negative', value < 0);
      bar.classList.toggle('minimum', f.minimum === position);
      bar.classList.toggle(
        'excluded',
        search && ((!!f.range && (position < f.range[0] || position > f.range[1])) || f.phase === 'end')
      );
      bar.classList.toggle(
        'merge-left',
        !!f.mergeBounds && position >= f.mergeBounds[0] && position < f.mergeBounds[1]
      );
      bar.classList.toggle(
        'merge-right',
        !!f.mergeBounds && position >= f.mergeBounds[1] && position < f.mergeBounds[2]
      );
      bar.querySelector('.bar-index')!.textContent = `[${position}]`;
      bar.querySelector('.bar-marker')!.textContent = f.minimum === position ? 'min' : '';
      bar.setAttribute(
        'aria-label',
        `下标 ${position}，数值 ${value}${showOrigins ? `，原始位置 ${bar.dataset.barId}` : ''}`
      );
    });
    $('.round-caption').textContent = f.round
      ? `第 ${f.round} ${search ? '次检查' : '轮'} · ${phaseNames[f.phase]}`
      : phaseNames[f.phase];
    $('.phase-indicator').textContent = search
      ? `目标 ${target}`
      : f.mergeBounds
        ? `左段 [${f.mergeBounds[0]},${f.mergeBounds[1] - 1}] · 右段 [${f.mergeBounds[1]},${f.mergeBounds[2] - 1}]`
        : f.minimum !== undefined
          ? `最小值候选 [${f.minimum}]`
          : f.phase === 'end'
            ? '已排序'
            : '升序排列';
    const callout = $('.comparison-callout');
    callout.textContent = ['compare', 'found'].includes(f.phase)
      ? f.title
      : f.phase === 'end'
        ? '本次演示结束'
        : '';
    callout.hidden = asking || !callout.textContent;
    const changed = f.next?.some((v, i) => v !== f.values[i]);
    $('.next-preview').innerHTML = asking
      ? `<div class="stage-explanation">${esc(f.prediction!.question)}</div>`
      : changed
        ? `<div><span class="eyebrow violet">下一步预览</span><span>移动后将变成</span></div><div class="preview-array">${f.next!.map((v, i) => `<span class="${v !== f.values[i] ? 'changed' : ''}">${v}</span>`).join('')}</div>`
        : `<div class="stage-explanation"><span class="pulse-dot"></span>${esc(f.explanation)}</div>`;
    if (!asking && changed && f.active.length === 2) {
      const [a, b] = f.active,
        x1 = ((a + 0.5) * 1000) / values.length,
        x2 = ((b + 0.5) * 1000) / values.length;
      $('.stage-arrows').innerHTML =
        `<svg viewBox="0 0 1000 320" preserveAspectRatio="none" aria-hidden="true"><defs><marker id="swap-arrow" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 8 4 0 8Z" fill="currentColor"/></marker></defs><path d="M ${x1} 62 Q ${(x1 + x2) / 2} -3 ${x2} 62" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="5 6" marker-end="url(#swap-arrow)"/></svg>`;
    } else $('.stage-arrows').innerHTML = '';
    const buffer = $('.merge-buffer');
    buffer.hidden = !f.auxiliary;
    if (f.auxiliary)
      buffer.innerHTML = `<div class="buffer-caption"><span>临时合并区 [${f.auxiliary.start},${f.auxiliary.start + f.auxiliary.values.length - 1}]</span><small>填满后再写回原数组</small></div><div class="buffer-slots">${f.auxiliary.values.map((v, i) => `<div class="${v === null ? 'empty' : 'filled'}"><b>${v === null ? '·' : v}</b><small>[${f.auxiliary!.start + i}]</small></div>`).join('')}</div>`;
    $('.comparison-count').textContent = String(f.comparisons);
    $('.secondary-count').textContent = String(f[topic.counter.field]);
    $('.algo-step-count').textContent = `${index + 1} / ${frames.length}`;
    const seek = $<HTMLInputElement>('.algorithm-seek');
    seek.max = String(frames.length - 1);
    seek.value = String(index);
    $<HTMLButtonElement>('[data-action="previous"]').disabled = index === 0;
    $<HTMLButtonElement>('[data-action="next"]').disabled = index === frames.length - 1;
    const play = $<HTMLButtonElement>('[data-action="play"]');
    play.innerHTML = playing ? `${icon('pause')}暂停` : `${icon('play')}播放`;
    play.setAttribute('aria-pressed', String(playing));
    play.disabled = asking;
    $('.algorithm-explanation').innerHTML =
      `<span class="eyebrow gold">${topic.name} · ${phaseNames[f.phase]}</span><h2>${asking ? '先想一步' : esc(f.title)}</h2><p>${asking ? '先判断这一步如何处理，再看变化。' : esc(f.explanation)}</p><div class="algorithm-phases">${topic.steps.map((step, i) => `${i ? icon('arrow') : ''}<span>${step}</span>`).join('')}</div>`;
    $('.algorithm-code').hidden = tab !== 'code';
    if (tab === 'code' && !editor) {
      $('.algorithm-code').innerHTML =
        '<span class="eyebrow">关键逻辑 · 伪代码</span><div class="algorithm-code-editor"></div>';
      editor = new CodeEditor($('.algorithm-code-editor'), 'python', topic.pseudocode, {
        readonly: true,
        label: '算法关键逻辑伪代码',
      });
    }
    $('.prediction-box').innerHTML = showQuestion
      ? `<div class="question-label">${icon('spark')}预测下一步</div><p>${f.prediction ? f.prediction.question : index === frames.length - 1 ? '演示已结束，可以回退到比较步骤重新预测。' : '走到一个比较步骤，看看下一步应怎样处理。'}</p>${f.prediction ? `<div class="prediction-options">${f.prediction.choices.map((c) => `<button class="button small quiet" data-predict="${c.id}">${c.label}</button>`).join('')}</div>` : ''}${feedback ? `<div class="prediction-response" role="status">${esc(feedback)}</div>` : ''}<button class="text-action" data-action="next" ${index === frames.length - 1 ? 'disabled' : ''}>验证下一步${icon('arrow')}</button>`
      : `<button class="button quiet predict-toggle" data-action="predict" ${index === frames.length - 1 ? 'disabled' : ''}>${icon('spark')}预测下一步</button>`;
  }
  function move(n: number) {
    index = Math.max(0, Math.min(frames.length - 1, n));
    feedback = '';
    paint();
  }
  function schedule() {
    if (!playing) return;
    timer = setTimeout(
      () => {
        if (!playing) return;
        move(index + 1);
        if (index === frames.length - 1) {
          stop();
          paint();
        } else schedule();
      },
      1000 / Number($<HTMLSelectElement>('.algorithm-speed').value)
    );
  }
  function restart(next: number[], newTarget: number) {
    try {
      const nextFrames = createAlgorithm(id, next, newTarget);
      stop();
      values = [...next];
      target = newTarget;
      frames = nextFrames;
      index = 0;
      feedback = '';
      makeBars();
      paint();
      study.updateData();
      $('.algorithm-error').textContent = '';
    } catch (error) {
      $('.algorithm-error').textContent = (error as Error).message;
    }
  }
  function loadExample() {
    const example = topic.experiment;
    $<HTMLTextAreaElement>('#algorithm-data').value = example.values.join(', ');
    if (search) $<HTMLInputElement>('#search-target').value = String(example.target ?? target);
    restart(example.values, example.target ?? target);
    $('.algorithm-dock').scrollIntoView({
      block: 'start',
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  }
  const study = mountAlgorithmStudy($('.algorithm-study'), id, () => ({ values, target }), loadExample);
  const submit = (event: Event) => {
    event.preventDefault();
    try {
      const next = parseValues($<HTMLTextAreaElement>('#algorithm-data').value),
        raw = search ? $<HTMLInputElement>('#search-target').value.trim() : '6',
        nextTarget = Number(raw);
      if (!raw || !Number.isSafeInteger(nextTarget) || Math.abs(nextTarget) > 999)
        throw new Error('请输入 -999 到 999 之间的查找目标。');
      restart(next, nextTarget);
    } catch (error) {
      $('.algorithm-error').textContent = (error as Error).message;
    }
  };
  const click = (event: Event) => {
    const el = (event.target as Element).closest<HTMLElement>('button');
    if (!el) return;
    if (el.closest('.algorithm-study')) {
      if (playing) {
        stop();
        paint();
      }
      return;
    }
    if (el.dataset.algoTab || el.dataset.action === 'predict') {
      tab = el.dataset.algoTab ?? 'exercise';
      if (tab === 'exercise') {
        stop();
        if (!frames[index].prediction) {
          const next = frames.findIndex((frame, i) => i > index && frame.prediction);
          if (next !== -1) {
            index = next;
            feedback = '';
          }
        }
      }
      root.querySelectorAll<HTMLElement>('[data-algo-tab]').forEach((button) => {
        button.classList.toggle('selected', button.dataset.algoTab === tab);
        button.setAttribute('aria-pressed', String(button.dataset.algoTab === tab));
      });
      paint();
      return;
    }
    if (el.dataset.predict) {
      const answer = el.dataset.predict;
      feedback =
        answer === frames[index].prediction?.answer
          ? '预测正确。点击“验证下一步”观察实际处理。'
          : '再对照当前数据和关键逻辑，或进入下一步验证。';
      paint();
      root.querySelector<HTMLButtonElement>(`[data-predict="${answer}"]`)?.focus();
      return;
    }
    if (el.dataset.sample) {
      if (el.dataset.sample === 'experiment') {
        loadExample();
        return;
      }
      const sample = topic.requiresSorted
        ? el.dataset.sample === 'repeat'
          ? [1, 2, 4, 4, 6, 8]
          : [1, 3, 5, 7, 9, 11, 13, 15]
        : el.dataset.sample === 'repeat'
          ? [3, 1, 3, 2, 1]
          : [8, 6, 5, 2, 1];
      $<HTMLTextAreaElement>('#algorithm-data').value = sample.join(', ');
      restart(sample, target);
      return;
    }
    if (el.dataset.barId) {
      const position = frames[index].ids.indexOf(Number(el.dataset.barId));
      $('.phase-indicator').textContent =
        `下标 ${position} · 值 ${frames[index].values[position]} · 原始位置 ${el.dataset.barId}`;
      return;
    }
    switch (el.dataset.action) {
      case 'previous':
        stop();
        move(index - 1);
        break;
      case 'next':
        stop();
        move(index + 1);
        break;
      case 'play':
        if (playing) stop();
        else {
          if (index === frames.length - 1) move(0);
          playing = true;
          schedule();
        }
        paint();
        break;
      case 'origins':
        showOrigins = !showOrigins;
        el.setAttribute('aria-pressed', String(showOrigins));
        paint();
        break;
      case 'study':
        stop();
        paint();
        study.showOverview();
        break;
    }
  };
  const onSeek = () => {
    stop();
    move(Number($<HTMLInputElement>('.algorithm-seek').value));
  };
  const onSpeed = () => {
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
  root.addEventListener('click', click);
  $('.algorithm-input-form').addEventListener('submit', submit);
  $('.algorithm-seek').addEventListener('input', onSeek);
  $('.algorithm-speed').addEventListener('change', onSpeed);
  document.addEventListener('visibilitychange', visibility);
  const unbindNavigation = mountAlgorithmDrawer(root, id);
  makeBars();
  paint();
  return () => {
    stop();
    editor?.destroy();
    study.dispose();
    unbindNavigation();
    root.removeEventListener('click', click);
    document.removeEventListener('visibilitychange', visibility);
  };
}

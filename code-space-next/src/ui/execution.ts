import { CodeEditor } from './editor.ts';
import { icon, esc } from './icons.ts';
import { MemoryView } from './memory-view.ts';
import { mountCodeTutor } from './code-ai.ts';
import { runtimeProfiles } from '../runtime/capabilities.ts';
import { RuntimeClient } from '../runtime/client.ts';
import { changesAt, stepOver, valueText } from '../model/trace-state.ts';
import { frameIndices, wholeTraceRange } from '../model/export-plan.ts';
import { languageFiles, languageNames } from '../content/curriculum.ts';
import { drafts, draftKey, toast, type Draft } from '../state.ts';
import type { Language, TraceFrame, TraceResult } from '../types.ts';

interface Options {
  language: Language;
  lesson: string;
  code: string;
  input: string;
  compact?: boolean;
  view?: 'flow' | 'memory';
  files?: Record<string, string>;
  onResult?: (result: TraceResult) => void;
  onDraftChange?: (draft: Draft) => void;
}
const kindNames = {
  statement: '执行语句',
  condition: '条件判断',
  call: '函数调用',
  return: '函数返回',
  output: '输出',
  end: '运行结束',
  yield: '生成器暂停',
  exception: '异常传播',
};
export function mountExecution(root: HTMLElement, options: Options) {
  const key = draftKey(options.language, options.lesson);
  const draft: Draft = drafts.get(key) || { code: options.code, input: options.input, prediction: '' };
  drafts.set(key, draft);
  draft.files ||= { ...options.files };
  const client = new RuntimeClient();
  let result = draft.result,
    previous: TraceResult | undefined = draft.previousResult,
    index = draft.frameIndex || 0,
    playing = false,
    generation = 0,
    disposed = false,
    running = false,
    exporting = false;
  let exportController: AbortController | undefined;
  let exportFrames: number[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;
  let compare = false,
    inspector = 'explain';
  let paintedFiles: Draft['files'];
  let paintedFileResult: TraceResult | undefined;
  const compiled = options.language !== 'javascript';
  let runtimeView = options.view || 'flow';
  const profile = runtimeProfiles[options.language];
  const engineNote = `<div class="runtime-engine-note"><span>${esc(profile.label)} ${profile.credit ? `· <a href="${profile.credit.url}" target="_blank" rel="noopener noreferrer">${profile.credit.title}</a>` : ''}</span><details><summary>运行范围</summary><p>${esc(profile.details)}</p></details></div>`;
  root.classList.add('execution-workspace');
  root.classList.toggle('compact', !!options.compact);
  root.classList.toggle('full', !options.compact);
  root.innerHTML = `<div class="execution-layout"><div class="execution-main"><div class="execution-toolbar"><div class="toolbar-caption">${icon('code')}<span>${options.compact ? '代码与运行过程' : '执行工作台'}</span><span class="runtime-language">${languageNames[options.language]}</span></div><span class="run-status" role="status">${compiled ? '首次运行将按需准备编译组件' : '修改代码，运行后观察每一步'}</span><div class="run-actions"><button class="button quiet small" type="button" data-ai-toggle aria-expanded="false">${icon('spark')}AI 助教</button><button class="button small primary" data-act="run">${icon('play')}运行<span class="key-hint">⌘ / Ctrl ↵</span></button><button class="button small icon-button" title="停止运行" aria-label="停止运行" data-act="stop" disabled>${icon('stop')}</button><button class="button small icon-button" title="重置示例" aria-label="重置示例" data-act="reset">${icon('reset')}</button></div></div>
  ${engineNote}
  <div class="playback-dock"><div class="step-buttons"><button class="button small icon-button" data-act="first" title="回到开头" aria-label="回到开头">${icon('reset')}</button><button class="button small" data-act="prev">${icon('previous')}上一步</button><button class="button small gold-button" data-act="play">${icon('play')}播放</button><button class="button small" data-act="next">下一步${icon('next')}</button><button class="button small step-extra" data-act="over" title="跳过更深的函数作用域">${icon('over')}步过</button></div><div class="seek-area"><div class="seek-description"><span class="phase-label">等待运行</span><span class="step-count">0 / 0</span></div><input class="trace-seek" type="range" min="0" max="0" value="0" aria-label="执行步骤" disabled></div><label class="speed-label">速度<select class="speed" aria-label="回放速度"><option value="0.5">0.5×</option><option value="1" selected>1×</option><option value="2">2×</option></select></label><button class="button small comparison-toggle" data-act="compare" disabled>${icon('compare')}与上次比较</button></div><div class="trace-markers" aria-label="关键执行步骤"></div>
  <details class="trace-export"><summary>${icon('into')}导出 PNG / GIF</summary>
    <div class="trace-export-body">
      <div class="trace-export-buttons"><button class="button quiet small" data-act="export-current" disabled>当前步骤 PNG</button><button class="button quiet small" data-act="export-final" disabled>最终结果 PNG</button></div>
      <fieldset class="trace-export-options" aria-describedby="${key}-export-plan" disabled>
        <legend>演示 GIF · 共 <span class="export-total">0</span> 步</legend>
        <label>起始步骤 <input class="export-start" type="number" min="1" value="1"></label>
        <label>结束步骤 <input class="export-end" type="number" min="1" value="1"></label>
        <label>步进间隔 <input class="export-interval" type="number" min="1" value="1"></label>
        <label>每帧停留 <select class="export-delay"><option value="500">0.5 秒</option><option value="850" selected>0.85 秒</option><option value="1500">1.5 秒</option></select></label>
      </fieldset>
      <output class="trace-export-hint" id="${key}-export-plan" aria-live="polite">运行后可选择演示步骤。</output>
      <div class="trace-export-buttons"><button class="button gold-button small" data-act="export-gif" disabled>生成 GIF</button><button class="button quiet small" data-act="export-cancel" hidden>取消导出</button><span class="export-status" role="status"></span></div>
    </div>
  </details>
  <div class="execution-grid"><section class="source-pane pane"><div class="pane-heading"><span>${icon('code')}${languageFiles[options.language]}</span><button class="text-action" data-act="copy">复制代码</button></div><div class="code-editor-host"></div><div class="source-input"><label for="${key}-stdin">标准输入 <span>程序运行时读取这里的内容</span></label><textarea id="${key}-stdin" class="stdin" rows="2" spellcheck="false" placeholder="例如 18；每次输入单独占一行">${esc(draft.input)}</textarea></div></section>
  <section class="runtime-pane pane"><div class="pane-heading"><span>${icon('layers')}调用与数据</span><span class="scope-badge">尚未运行</span></div><div class="stale-message" hidden>${icon('info')}代码或输入已改变，请重新运行以更新轨迹。</div><div class="runtime-view-tabs"><button data-act="view-flow">执行流</button><button data-act="view-memory">内存与对象</button></div><div class="runtime-canvas"></div><div class="memory-canvas"></div><div class="run-summary"></div></section>
  <aside class="inspector-pane pane"><div class="inspector-tabs"><button class="selected" data-inspector="explain">解释</button><button data-inspector="variables">变量</button><button data-inspector="output">输出</button></div><div class="inspector-content"></div><div class="inspector-note">${icon('info')}逐步回放本次运行。<br>标亮的语句与画面状态一一对应。</div></aside></div>
  <div class="virtual-files-host"></div><div class="run-comparison" hidden></div></div></div>`;
  const select = <T extends HTMLElement = HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const stdin = select<HTMLTextAreaElement>('.stdin');
  const memoryView = new MemoryView(select('.memory-canvas'));
  function syncView() {
    select('.runtime-pane').classList.toggle('memory-active', runtimeView === 'memory');
    root.querySelectorAll<HTMLElement>('[data-act^="view-"]').forEach((button) => {
      const selected = button.dataset.act === 'view-' + runtimeView;
      button.classList.toggle('selected', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
  }
  syncView();
  const editor = new CodeEditor(select('.code-editor-host'), options.language, draft.code, {
    onChange(code) {
      draft.code = code;
      updateStale();
      options.onDraftChange?.(draft);
    },
    onRun: () => {
      void run();
    },
  });
  const stale = () =>
    !!result &&
    (draft.code !== draft.runCode ||
      draft.input !== draft.runInput ||
      JSON.stringify(draft.files) !== JSON.stringify(draft.runFiles || {}));
  const tutor = mountCodeTutor(root, () => ({
    language: options.language,
    code: editor.code,
    ...(!stale() && result?.error ? { diagnostic: result.error } : {}),
  }));
  function paintFiles() {
    if (paintedFiles === draft.files && paintedFileResult === result) return;
    paintedFiles = draft.files;
    paintedFileResult = result;
    const host = select('.virtual-files-host'),
      initial = Object.entries(draft.files || {}),
      output = Object.entries(result?.files || {});
    if (!initial.length && !output.length) {
      host.innerHTML = '';
      return;
    }
    const wasOpen = host.querySelector('details')?.open;
    host.innerHTML = `<details class="virtual-files" ${wasOpen ? 'open' : ''}><summary>${icon('book')}实验虚拟文件 · ${initial.length} 个初始文件 / ${output.length} 个运行结果</summary><p>初始文件可修改，重新运行后生效。每次执行从这里的内容开始，生成文件仅保留在本次实验中。</p><div class="virtual-file-grid">${initial.map(([name, text]) => `<label class="virtual-file"><b>${esc(name)}</b><textarea data-virtual-file="${esc(name)}" aria-label="初始文件 ${esc(name)}" rows="5" maxlength="32000" spellcheck="false">${esc(text)}</textarea></label>`).join('')}${output.map(([name, text]) => `<div class="virtual-file result-file"><b>${esc(name)} <small>本次运行结果</small></b><pre>${esc(text || '（空文件）')}</pre></div>`).join('')}</div></details>`;
  }
  const frame = () => result?.frames[index];
  function stopPlayback() {
    playing = false;
    clearTimeout(timer);
    timer = undefined;
  }
  function updateStale() {
    const changed = stale();
    select('.stale-message').hidden = !changed;
    if (changed) {
      stopPlayback();
      editor.clearHighlight();
    } else if (frame()) editor.highlight(frame()!.line, frame()!.phase);
    select('.runtime-canvas').classList.toggle('stale', changed);
    syncControls();
  }
  function syncControls() {
    const valid = !!result?.frames.length && !stale() && !running && !exporting;
    const end = !valid || index >= result!.frames.length - 1;
    for (const action of ['prev', 'first'])
      select<HTMLButtonElement>(`[data-act="${action}"]`).disabled = !valid || index === 0;
    for (const action of ['next', 'over']) select<HTMLButtonElement>(`[data-act="${action}"]`).disabled = end;
    const play = select<HTMLButtonElement>('[data-act="play"]');
    play.disabled = !valid || result!.frames.length < 2;
    play.innerHTML = playing ? `${icon('pause')}暂停` : `${icon('play')}播放`;
    play.setAttribute('aria-pressed', String(playing));
    const seek = select<HTMLInputElement>('.trace-seek');
    seek.disabled = !valid;
    seek.max = String(Math.max(0, (result?.frames.length || 1) - 1));
    seek.value = String(index);
    select('.step-count').textContent =
      `${result?.frames.length ? index + 1 : 0} / ${result?.frames.length || 0}`;
    select<HTMLButtonElement>('[data-act="run"]').disabled = running || exporting;
    select<HTMLButtonElement>('[data-act="stop"]').disabled = !running;
    select<HTMLButtonElement>('[data-act="reset"]').disabled = exporting;
    select<HTMLButtonElement>('[data-ai-toggle]').disabled = exporting;
    select<HTMLButtonElement>('[data-act="compare"]').disabled = !previous || !result || exporting;
    select<HTMLSelectElement>('.speed').disabled = exporting;
    const available = !!result && !stale() && !running && !exporting;
    for (const action of ['export-current', 'export-final'])
      select<HTMLButtonElement>(`[data-act="${action}"]`).disabled = !available;
    select<HTMLButtonElement>('[data-act="export-gif"]').disabled = !available || !exportFrames.length;
    select<HTMLFieldSetElement>('.trace-export-options').disabled = !available || !result?.frames.length;
    select<HTMLButtonElement>('[data-act="export-cancel"]').hidden = !exporting;
  }
  function narrative(current: TraceFrame) {
    const changes = changesAt(result!.frames, index);
    const before = result!.frames[index - 1];
    if (current.kind === 'yield')
      return `生成器暂停并交出 ${valueText(current.returnValue)}，局部状态会保留到下一次恢复。`;
    if (current.kind === 'exception')
      return `异常 ${current.exception?.type || ''} 正在按语言规则传播。${current.exception?.message || ''} 后续捕获分支或运行诊断决定如何处理。`;
    if (current.phase === 'end')
      return result?.error
        ? '运行在这里中断，已保留此前能够观察到的状态。'
        : '本次运行已经结束。你可以回到任意一步，查看结果是怎样得到的。';
    if (current.expression)
      return `条件 ${current.expression.source} 的结果为 ${valueText(current.expression.result)}。${current.expression.result === true ? '程序将沿成立的路径继续。' : current.expression.result === false ? '程序将沿不成立的路径继续。' : ''}`;
    if (before && current.scopes.length > before.scopes.length)
      return '程序进入了一个新的作用域。参数与局部变量会在对应的空间中出现。';
    if (before && current.scopes.length < before.scopes.length)
      return '程序已经离开内部作用域，继续执行调用方。查看调用方新出现或改变的变量。';
    if (current.kind === 'return')
      return '程序正在处理 return 语句。计算出的值将交回调用处，随后由调用方继续执行。';
    if (changes.size)
      return (
        [...changes.entries()]
          .slice(0, 3)
          .map(([name, c]) => `${name.split(':').pop()}：${valueText(c.before)} → ${valueText(c.after)}`)
          .join('；') + '。这些变化是与真正的前一个快照比较得到的。'
      );
    return current.phase === 'before'
      ? '标亮的是当前执行位置。快照包含此前已经完成的操作；同一行可能包含多项运算，点击下一步观察新的变化。'
      : '标亮语句已经执行。查看数据是否改变，再继续前进。';
  }
  function paintInspector() {
    const current = frame();
    if (!current) {
      select('.inspector-content').innerHTML =
        `<div class="inspector-empty">${icon('book')}<h3>每一步，都有理由。</h3><p>运行代码后，这里会解释当前语句、变量变化与输出。</p></div>`;
      return;
    }
    if (inspector === 'output')
      select('.inspector-content').innerHTML =
        `<div class="eyebrow">当前步骤的标准输出</div><pre class="stdout">${esc(current.stdout || '尚未输出')}</pre>${current.stderr ? `<div class="eyebrow">标准错误</div><pre class="stdout">${esc(current.stderr)}</pre>` : ''}<p class="muted small-copy">这里只显示到当前步骤为止产生的内容。</p>`;
    else if (inspector === 'variables')
      select('.inspector-content').innerHTML =
        current.scopes
          .map(
            (s) =>
              `<div class="inspect-scope"><h3>${esc(s.name)}</h3>${s.variables.map((v) => `<div class="inspect-variable"><span>${esc(v.name)}<small>${esc(v.type)}</small></span><code>${esc(valueText(v.value))}</code></div>`).join('') || '<p class="muted">当前还没有变量。</p>'}</div>`
          )
          .join('') || '<p class="muted">当前还没有变量。</p>';
    else
      select('.inspector-content').innerHTML =
        `<span class="eyebrow gold">${kindNames[current.kind]}</span><h3>这一刻发生什么</h3><p class="step-narrative">${esc(narrative(current))}</p><div class="current-statement"><span>第 ${current.line} 行 · ${current.phase === 'before' ? '当前执行点' : current.phase === 'after' ? '执行后' : '已结束'}</span><code>${esc(current.source)}</code></div>${current.kind === 'condition' ? '<div class="teaching-note">判断决定下一条路径。关注条件使用的变量，以及它们此刻的值。</div>' : ''}`;
  }
  function paint() {
    const current = frame();
    paintFiles();
    paintComparison();
    select('.run-summary').innerHTML = result
      ? `<div class="run-outcome"><span>本次运行最终输出</span><code>${esc(result.stdout.trim() || '无输出')}</code><span class="${result.error ? 'error' : 'success'}-pill">${result.error ? '运行未完成' : '运行完成'}</span></div>${result.error ? `<details class="run-diagnostics" open><summary>诊断信息</summary><pre>${esc(result.error)}</pre></details>` : ''}`
      : '';

    if (!current) {
      memoryView.clear();
      editor.clearHighlight();
      select('.scope-badge').textContent = result?.error ? '无可回放快照' : '尚未运行';
      select('.phase-label').textContent = result ? '未生成快照' : '等待运行';
      select('.trace-markers').innerHTML = '';
      select('.runtime-canvas').innerHTML =
        `<div class="runtime-empty"><div class="empty-orbit">${icon('function')}<span class="empty-node n1">n = 3</span><span class="empty-node n2">return</span></div><h3>跟随数据，走进程序。</h3><p>${result?.error ? '编译或运行未完成，请查看下方的诊断信息。' : '点击运行。变量、数组与函数作用域<br>将在这里随着执行逐步展开。'}</p></div>`;
      paintInspector();
      updateStale();
      return;
    }
    if (runtimeView === 'memory') memoryView.paint(current, result?.frames[index - 1]);
    editor.highlight(current.line, current.phase);
    select('.scope-badge').textContent = `当前作用域：${current.scopes.at(-1)?.name || '程序'}`;
    select('.phase-label').textContent =
      `${kindNames[current.kind]} · 第 ${current.line} 行${current.phase === 'before' ? ' · 当前执行点' : current.phase === 'after' ? ' · 执行后' : ''}`;
    const changes = changesAt(result!.frames, index);
    const scopes = current.scopes;
    const tokens = new Set(
      current.source
        .replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '')
        .match(/[$_\p{ID_Start}][$\p{ID_Continue}]*/gu) || []
    );
    const referenced = [
      ...new Map(
        scopes
          .flatMap((s) => s.variables)
          .filter((v) => tokens.has(v.name))
          .map((v) => [v.name, v])
      ).values(),
    ].slice(0, 4);
    const prevFrame = result!.frames[index - 1];
    const returning = prevFrame && prevFrame.scopes.length > scopes.length && scopes.length;
    const returnedChanges = [...changes.entries()].filter(([, c]) => c.after !== '未初始化');
    const expressionView =
      !options.compact && current.phase !== 'end' && !current.expression && referenced.length
        ? `<div class="expression-panel"><span class="eyebrow">当前语句使用的数据</span><div class="expression-values">${referenced.map((v) => `<span><small>${esc(v.name)}</small><b>${esc(valueText(v.value))}</b></span>`).join('')}${icon('arrow')}<code>${esc(current.source)}</code></div><small>以当前执行点采集到的值为准。</small></div>`
        : '';
    const returnView =
      !options.compact && returning
        ? `<div class="return-visual"><span>${esc(prevFrame.scopes.at(-1)!.name)}</span>${icon('arrow')}<span>${esc(scopes.at(-1)!.name)}</span><small>回到外层作用域</small>${returnedChanges
            .slice(0, 2)
            .map(([name, c]) => `<strong>${esc(name.split(':').pop())} = ${esc(valueText(c.after))}</strong>`)
            .join('')}</div>`
        : '';
    select('.runtime-canvas').innerHTML =
      `${current.expression ? `<div class="condition-visual"><span>${esc(current.expression.source)}</span>${icon('arrow')}<b class="${current.expression.result ? 'truth' : 'falsehood'}">${esc(valueText(current.expression.result))}</b></div>` : ''}<div class="scope-connection-caption">${icon('layers')}${scopes.length > 1 ? `${scopes.length} 个作用域 · 分开保存各自的数据` : '一个作用域，保存此刻的数据'}</div><div class="scope-graph ${scopes.length > 1 ? 'has-call' : ''}">${scopes
        .map(
          (scope, i) =>
            `<section class="scope-card ${i === scopes.length - 1 ? 'active-scope' : ''} ${prevFrame?.scopes.some((s) => s.id === scope.id) ? '' : 'new-scope'}"><header><span class="scope-dot"></span><h3>${esc(scope.name)}</h3><small>${i === 0 ? '调用入口' : `作用域 ${i + 1}`}</small></header><div class="scope-variables">${
              scope.variables
                .map((variable) => {
                  const change = changes.get(`${scope.id}:${variable.name}`);
                  const array = Array.isArray(variable.value);
                  return `<div class="data-variable ${change ? 'is-changed' : ''}"><div class="variable-label"><span>${esc(variable.name)}</span><small>${esc(variable.type)}</small>${variable.objectId ? `<small class="object-id">${esc(variable.objectId)}</small>` : ''}</div>${
                    array
                      ? `<div class="array-values">${(variable.value as unknown[])
                          .slice(0, 20)
                          .map(
                            (v, j) =>
                              `<span class="array-data-cell"><b>${esc(typeof v === 'object' ? JSON.stringify(v) : v)}</b><small>[${j}]</small></span>`
                          )
                          .join('')}</div>`
                      : `<div class="variable-value">${change && change.before !== undefined ? `<span class="before-value">${esc(valueText(change.before))}</span>${icon('arrow')}` : ''}<b>${esc(valueText(variable.value))}</b></div>`
                  }</div>`;
                })
                .join('') || '<div class="no-local-vars">等待语句执行，局部数据将在这里出现。</div>'
            }</div></section>`
        )
        .join(
          '<div class="call-connection">' + icon('arrow') + '<small>进入</small></div>'
        )}</div>${expressionView}${returnView}${!scopes.length ? '<div class="no-scope">正在进入程序，下一步将建立作用域。</div>' : ''}<div class="frame-note"><span class="pulse-dot"></span>${current.phase === 'end' ? '本次运行已结束，可回退查看。' : current.phase === 'before' ? '当前执行点 · 包含此前已经完成的操作' : '执行后快照 · 查看这一条语句带来的改变'}</div>`;
    const markers = result!.frames
      .map((f, i) => ({ f, i }))
      .filter(({ f }) => ['condition', 'return', 'output', 'end'].includes(f.kind));
    const stride = Math.max(1, Math.ceil(markers.length / 9));
    select('.trace-markers').innerHTML = markers
      .filter((_, i) => i % stride === 0)
      .slice(0, 9)
      .map(
        ({ f, i }) =>
          `<button data-frame="${i}" class="${i === index ? 'selected' : ''}"><span></span>${kindNames[f.kind]} <small>${i + 1}</small></button>`
      )
      .join('');
    paintInspector();
    updateStale();
  }
  function paintComparison() {
    const panel = select('.run-comparison');
    panel.hidden = !compare || !previous || !result;
    if (panel.hidden) return;
    panel.innerHTML = `<div class="compare-heading">${icon('compare')}两次运行的结果对照 <span>分别回放各自的轨迹；这里比较最终结果。</span></div><div class="result-pair"><div><small>上一次运行</small><strong>${esc(previous!.stdout.trim() || '无输出')}</strong><span>${previous!.frames.length} 个快照${previous!.error ? ' · 运行中断' : ''}</span></div>${icon('arrow')}<div><small>本次运行</small><strong>${esc(result!.stdout.trim() || '无输出')}</strong><span>${result!.frames.length} 个快照${result!.error ? ' · 运行中断' : ''}</span></div></div>`;
  }
  function move(next: number) {
    if (!result?.frames.length || stale()) return;
    index = Math.max(0, Math.min(result.frames.length - 1, next));
    draft.frameIndex = index;
    paint();
  }
  function previewExportRange() {
    const hint = select<HTMLOutputElement>('.trace-export-hint');
    const total = result?.frames.length ?? 0;
    exportFrames = [];
    hint.classList.remove('is-invalid');
    if (!total) {
      hint.textContent = '运行后可选择演示步骤。';
      return;
    }
    const start = select<HTMLInputElement>('.export-start').valueAsNumber;
    const end = select<HTMLInputElement>('.export-end').valueAsNumber;
    const interval = select<HTMLInputElement>('.export-interval').valueAsNumber;
    try {
      exportFrames = frameIndices(total, start, end, interval);
      const seconds = (exportFrames.length * Number(select<HTMLSelectElement>('.export-delay').value)) / 1000;
      hint.textContent = `${exportFrames.length} 帧 · 约 ${Math.round(seconds * 10) / 10} 秒 · 保留所选区间首尾`;
    } catch (error) {
      const message = error instanceof Error ? error.message : '导出范围无效。';
      hint.textContent = message;
      hint.classList.add('is-invalid');
      return message;
    }
  }
  function resetExportRange() {
    const count = result?.frames.length ?? 0;
    const range = wholeTraceRange(count);
    select('.export-total').textContent = String(count);
    const start = select<HTMLInputElement>('.export-start');
    const end = select<HTMLInputElement>('.export-end');
    start.max = end.max = String(range.end);
    start.value = String(range.start);
    end.value = String(range.end);
    select<HTMLInputElement>('.export-interval').value = String(range.interval);
    select('.export-status').textContent = '';
    previewExportRange();
  }
  async function waitForPaint(signal: AbortSignal) {
    signal.throwIfAborted();
    await new Promise<void>((resolve) => setTimeout(resolve, 100));
    signal.throwIfAborted();
  }
  async function exportSnapshot(mode: 'current' | 'final' | 'gif') {
    if (!result || stale() || running || exporting) return;
    const status = select<HTMLElement>('.export-status');
    if (mode === 'gif') {
      const error = previewExportRange();
      if (error) {
        status.textContent = error;
        syncControls();
        return;
      }
      if (!exportFrames.length) return;
    }
    const steps = exportFrames;
    stopPlayback();
    const savedIndex = index;
    const savedScroll = editor.view.scrollDOM.scrollTop;
    const grid = select<HTMLElement>('.execution-grid');
    const previousInert = grid.inert;
    const previousTutorInert = tutor.panel.inert;
    const controller = new AbortController();
    const signal = controller.signal;
    exportController = controller;
    exporting = true;
    grid.inert = true;
    tutor.panel.inert = true;
    grid.classList.add('export-capture');
    syncControls();
    let gif: { close: () => void } | undefined;
    try {
      status.textContent = '正在准备导出组件…';
      const capture = await import('../export/capture.ts');
      const size = capture.captureSize(grid, mode === 'gif' ? 'gif' : 'png');
      const snapshot = async (frameIndex?: number) => {
        signal.throwIfAborted();
        if (frameIndex !== undefined && result?.frames.length) {
          move(frameIndex);
          editor.revealLine(result.frames[frameIndex].line);
        }
        await waitForPaint(signal);
        return capture.captureCanvas(grid, size, signal);
      };
      const fileBase = `astra-${options.language}-${options.lesson.replace(/[^a-z0-9_-]/gi, '-')}`;
      if (mode !== 'gif') {
        status.textContent = '正在生成图片…';
        const frameIndex = mode === 'final' && result.frames.length ? result.frames.length - 1 : index;
        const canvas = await snapshot(frameIndex);
        capture.downloadBlob(await capture.pngBlob(canvas, signal), `${fileBase}-${mode}.png`);
        status.textContent = 'PNG 已生成。';
      } else {
        const delay = Number(select<HTMLSelectElement>('.export-delay').value);
        const worker = new capture.GifWorker();
        gif = worker;
        for (const [position, frameIndex] of steps.entries()) {
          status.textContent = `正在生成 GIF：${position + 1} / ${steps.length} 帧…`;
          const canvas = await snapshot(frameIndex);
          if (position === 0) await worker.start(canvas.width, canvas.height, delay, signal);
          const context = canvas.getContext('2d', { willReadFrequently: true });
          if (!context) throw new Error('浏览器无法读取导出画面。');
          const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
          await worker.add(pixels, signal);
        }
        const blob = await worker.finish(signal);
        signal.throwIfAborted();
        capture.downloadBlob(blob, `${fileBase}.gif`);
        status.textContent = `GIF 已生成，共 ${steps.length} 帧。`;
      }
    } catch (error) {
      if (!disposed)
        status.textContent = signal.aborted
          ? '导出已取消。'
          : error instanceof Error
            ? `导出失败：${error.message}`
            : '导出失败，请重试。';
    } finally {
      gif?.close();
      if (!disposed) {
        exporting = false;
        exportController = undefined;
        grid.inert = previousInert;
        tutor.panel.inert = previousTutorInert;
        grid.classList.remove('export-capture');
        if (result?.frames.length) move(savedIndex);
        editor.view.scrollDOM.scrollTop = savedScroll;
        syncControls();
      }
    }
  }
  function schedule() {
    if (!playing || !result) return;
    const speed = Number(select<HTMLSelectElement>('.speed').value);
    timer = setTimeout(() => {
      if (!playing) return;
      move(index + 1);
      if (index >= result!.frames.length - 1) {
        stopPlayback();
        syncControls();
      } else schedule();
    }, 850 / speed);
  }
  async function run(test?: { input: string; files?: Record<string, string> }) {
    if (running || exporting) return;
    if (test) {
      draft.input = test.input;
      stdin.value = test.input;
      draft.files = { ...test.files };
    }
    if (draft.code.length > 30000 || draft.input.length > 8000) {
      toast('当前学习工作台支持 30000 字符以内的源码和 8000 字符以内的输入。');
      return;
    }
    stopPlayback();
    running = true;
    const currentGeneration = ++generation;
    syncControls();
    select('.run-status').textContent = '正在执行，生成本次运行的真实轨迹…';
    const source = draft.code,
      input = draft.input,
      files = { ...draft.files };
    select('.run-status').classList.remove('has-error');
    const next = await client.run({ language: options.language, code: source, input, files }, (message) => {
      if (!disposed && generation === currentGeneration) select('.run-status').textContent = message;
    });
    if (disposed || generation !== currentGeneration) return;
    previous = result;
    draft.previousResult = previous;
    result = next;
    draft.result = next;
    draft.runCode = source;
    draft.runInput = input;
    draft.runFiles = files;
    index = 0;
    draft.frameIndex = 0;
    resetExportRange();
    running = false;
    select('.run-status').textContent = next.error
      ? '编译或运行未完成，诊断信息见下方。'
      : `已生成 ${next.frames.length} 个快照 · ${next.elapsed} ms`;
    select('.run-status').classList.toggle('has-error', !!next.error);
    paint();
    options.onResult?.(next);
    return next;
  }
  function stopRun() {
    generation++;
    client.cancel();
    running = false;
    stopPlayback();
    select('.run-status').textContent = '已停止本次运行，可以修改后重试。';
    select('.run-status').classList.remove('has-error');
    syncControls();
  }
  const onClick = (event: Event) => {
    const target = (event.target as Element).closest<HTMLElement>('[data-act],[data-frame],[data-inspector]');
    if (!target) return;
    if (target.dataset.act === 'export-cancel') {
      exportController?.abort();
      return;
    }
    if (exporting) return;
    if (target.dataset.frame) {
      stopPlayback();
      move(Number(target.dataset.frame));
      return;
    }
    if (target.dataset.inspector) {
      inspector = target.dataset.inspector;
      root
        .querySelectorAll('[data-inspector]')
        .forEach((el) =>
          el.classList.toggle('selected', (el as HTMLElement).dataset.inspector === inspector)
        );
      paintInspector();
      return;
    }
    switch (target.dataset.act) {
      case 'export-current':
        void exportSnapshot('current');
        break;
      case 'export-final':
        void exportSnapshot('final');
        break;
      case 'export-gif':
        void exportSnapshot('gif');
        break;
      case 'view-flow':
        runtimeView = 'flow';
        syncView();
        paint();
        break;
      case 'view-memory':
        runtimeView = 'memory';
        syncView();
        paint();
        break;
      case 'run':
        void run();
        break;
      case 'stop':
        stopRun();
        break;
      case 'reset':
        generation++;
        client.cancelActive();
        running = false;
        stopPlayback();
        editor.setCode(options.code);
        stdin.value = options.input;
        draft.input = options.input;
        draft.files = { ...options.files };
        draft.result = undefined;
        draft.previousResult = undefined;
        draft.frameIndex = 0;
        result = undefined;
        previous = undefined;
        index = 0;
        select('.stale-message').hidden = true;
        select('.run-summary').innerHTML = '';
        select('.trace-markers').innerHTML = '';
        select('.run-status').textContent = '已恢复本课示例。';
        select('.run-status').classList.remove('has-error');
        paint();
        options.onDraftChange?.(draft);
        break;
      case 'copy':
        void navigator.clipboard
          .writeText(editor.code)
          .then(() => toast('代码已复制。'))
          .catch(() => toast('可在编辑器中全选并复制代码。'));
        break;
      case 'first':
        stopPlayback();
        move(0);
        break;
      case 'prev':
        stopPlayback();
        move(index - 1);
        break;
      case 'next':
        stopPlayback();
        move(index + 1);
        break;
      case 'over':
        stopPlayback();
        move(stepOver(result!.frames, index));
        break;
      case 'play':
        if (playing) stopPlayback();
        else {
          if (index === result!.frames.length - 1) move(0);
          playing = true;
          schedule();
        }
        syncControls();
        break;
      case 'compare':
        compare = !compare;
        target.setAttribute('aria-pressed', String(compare));
        paintComparison();
        break;
    }
  };
  const onInput = (event: Event) => {
    const file = (event.target as HTMLElement).dataset.virtualFile;
    if (file !== undefined) {
      draft.files![file] = (event.target as HTMLTextAreaElement).value;
      updateStale();
      options.onDraftChange?.(draft);
    } else if (event.target === stdin) {
      draft.input = stdin.value;
      updateStale();
      options.onDraftChange?.(draft);
    } else if ((event.target as HTMLElement).closest('.trace-export-options')) {
      select('.export-status').textContent = '';
      previewExportRange();
      syncControls();
    } else if ((event.target as HTMLElement).classList.contains('trace-seek')) {
      stopPlayback();
      move(Number((event.target as HTMLInputElement).value));
    }
  };
  const onSpeed = () => {
    if (playing) {
      clearTimeout(timer);
      schedule();
    }
  };
  const onVisibility = () => {
    if (document.hidden) {
      stopPlayback();
      syncControls();
    }
  };
  root.addEventListener('click', onClick);
  root.addEventListener('input', onInput);
  select('.speed').addEventListener('change', onSpeed);
  document.addEventListener('visibilitychange', onVisibility);
  if (result) select('.run-status').textContent = `已恢复本课最近的运行 · ${result.frames.length} 个快照`;
  resetExportRange();
  paint();
  return {
    run,
    draft,
    isRunning: () => running,
    stop: stopRun,
    dispose() {
      disposed = true;
      generation++;
      exportController?.abort();
      stopPlayback();
      client.cancel();
      tutor.dispose();
      editor.destroy();
      memoryView.dispose();
      root.removeEventListener('click', onClick);
      root.removeEventListener('input', onInput);
      document.removeEventListener('visibilitychange', onVisibility);
    },
  };
}

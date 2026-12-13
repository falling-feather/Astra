import { $, $$, icon, esc, pad } from './common.ts';
import { editDraft, openDraft, traceSource, initialCode, traceURL, activeSource } from './program.ts';
import { example, timeline, findVariableChange } from './model.ts';
import { replay } from './replay.ts';
import { traceMotion } from './trace-motion.ts';
import { getLesson, isCourseLanguage, languageFiles, orderedLessons } from '../src/content/curriculum.ts';
import { RuntimeClient } from '../src/runtime/client.ts';
import { CodeEditor } from '../src/ui/editor.ts';
import type { TraceFrame, Language } from '../src/types.ts';

const fmt = (v: unknown) => esc(typeof v === 'string' ? v : JSON.stringify(v));
const names = {
  call: '进入函数',
  return: '函数返回',
  statement: '执行语句',
  output: '写入输出',
  yield: '交出值',
  condition: '判断条件',
  exception: '出现异常',
  end: '程序结束',
};
function describe(frame: TraceFrame, previous?: TraceFrame) {
  const scope = frame.scopes.at(-1);
  if (frame.phase === 'before') return `即将执行第 ${frame.line} 行。图中保留了执行前的值。`;
  if (frame.kind === 'end' || frame.phase === 'end') return '本次执行已结束。拖动时间轴可以回看每一次变化。';
  if (frame.exception) return esc(frame.exception.message);
  if (frame.kind === 'call' && scope)
    return `进入 <code>${esc(scope.name)}</code>，这个调用有自己的局部变量。`;
  if (frame.returnValue !== undefined) {
    const dest = frame.scopes.at(-2)?.name;
    return `<code>${esc(scope?.name)}</code> 返回 <b>${fmt(frame.returnValue)}</b>${dest ? '，交回 <code>' + esc(dest) + '</code>。' : '，这次调用结束。'}`;
  }
  if (frame.expression?.result !== undefined)
    return `条件 <code>${esc(frame.expression.source)}</code> 的值为 <b>${fmt(frame.expression.result)}</b>。`;
  if (frame.stdout !== previous?.stdout && frame.stdout)
    return `输出新增 <b>${esc(frame.stdout.slice(previous?.stdout.length || 0))}</b>。`;
  const old = previous?.scopes.find((s) => s.id === scope?.id);
  const changes = scope?.variables.filter(
    (v) => JSON.stringify(v.value) !== JSON.stringify(old?.variables.find((o) => o.name === v.name)?.value)
  );
  if (changes?.length)
    return changes.map((v) => `<code>${esc(v.name)}</code> 的值是 <b>${fmt(v.value)}</b>`).join('，') + '。';
  return `第 ${frame.line} 行执行后的状态。继续一步，观察接下来发生的变化。`;
}
function statement(frame: TraceFrame) {
  const text = frame.source.trim();
  const ret = text.match(/^return\s+([a-zA-Z_]\w*)\s*([*+/-])\s*(-?\d+)\s*;$/);
  if (ret && frame.phase === 'after' && typeof frame.returnValue === 'number') {
    const v = frame.scopes.at(-1)?.variables.find((v) => v.name === ret[1]);
    if (typeof v?.value === 'number') {
      const op = ret[2] === '*' ? '×' : ret[2];
      return `<span class="equation">${v.value} ${op} ${ret[3]} <em>=</em> <strong>${frame.returnValue}</strong></span>`;
    }
  }
  return esc(text.slice(0, 90) || names[frame.kind]);
}
function flow(frame: TraceFrame, before?: TraceFrame) {
  const stacks = frame.scopes,
    returning = frame.returnValue !== undefined;
  return `<div class="flows">${
    stacks
      .map((s, i) => {
        const old = before?.scopes.find((x) => x.id === s.id);
        const isReturn = returning && i === stacks.length - 1;
        const link =
          i === 0
            ? ''
            : `<div class="path ${isReturn ? 'return' : ''}">${isReturn ? `返回 ${fmt(frame.returnValue)}` : '调用'}<i></i></div>`;
        return (
          link +
          `<div data-frame="${esc(s.id)}" class="scope ${i === stacks.length - 1 ? 'lit' : ''}"><div class="scope-title"><span>${pad(i + 1)}</span> ${esc(s.name)}</div>
    ${
      s.variables
        .map((v, j) => {
          const prior = old?.variables.find((x) => x.name === v.name);
          const changed = JSON.stringify(v.value) !== JSON.stringify(prior?.value);
          return `<button class="variable ${changed ? 'updated' : ''}" data-ident="${esc(v.name)}" data-scope="${i}" data-number="${j}" title="追踪 ${esc(v.name)} 的变化">
      <span>${esc(v.name)}</span><b>${changed && prior ? `<small>${fmt(prior.value)} → </small>` : ''}<span class="current-value">${fmt(v.value)}</span></b></button>`;
        })
        .join('') || '<small>暂无局部变量</small>'
    }
   </div>`
        );
      })
      .join('') || '<span>当前没有活动调用</span>'
  }</div>`;
}
export function trace(root: HTMLElement, language: Language, id: string) {
  const lang = isCourseLanguage(language) ? language : 'c',
    l = getLesson(lang, id) ?? example;
  const key = lang + '/' + l.id;
  const source = l.exercise ? traceSource(location.hash) : 'sample';
  activeSource.set(l, source);
  const state = openDraft(lang, l, source);
  const exercise = source === 'exercise' ? l.exercise : undefined;
  const runtime = new RuntimeClient();
  let busy = false,
    disposed = false,
    mapping = timeline([], false),
    raw = 0,
    exact: number | undefined;
  let watch: { scope: string; name: string } | undefined;
  root.innerHTML = `<div class="workspace tracker">
 <div class="work-head">
 <div class="row"><h1>程序追踪</h1><span class="slash"></span><select aria-label="语言" id="language">${['c', 'python', 'java'].map((x) => `<option value="${x}" ${x === lang ? 'selected' : ''}>${x === 'c' ? 'C 语言' : x === 'java' ? 'Java' : 'Python'}</option>`).join('')}</select>
 <select id="sample" aria-label="选择课例">${orderedLessons(lang)
   .map((s) => `<option value="${s.id}" ${l.id === s.id ? 'selected' : ''}>${esc(s.title)}</option>`)
   .join('')}</select></div>
 <div class="row"><a class="plain" href="#/lesson/${key}">${icon('book')} ${exercise ? '返回练习' : '阅读本课'}</a><button class="gold" id="run">${icon('play', 15)} 运行</button></div></div>
 <div class="desk">
 <div class="code-space"><div class="pane-label"><span>${icon('trace')} ${languageFiles[lang]}</span>
 ${l.exercise ? `<div class="segments origin" aria-label="追踪来源"><a class="${exercise ? '' : 'active'}" href="${traceURL(lang, l, 'sample')}">课例</a><a class="${exercise ? 'active' : ''}" href="${traceURL(lang, l, 'exercise')}">我的练习</a></div>` : ''}
 <button class="plain" id="original">${icon('start', 15)} 还原${exercise ? '练习' : '课例'}</button></div><div class="editor"></div>
 <label class="stdin">标准输入<textarea id="stdin" placeholder="按需输入，每项一行" rows="1">${esc(state.input)}</textarea></label></div>
 <div class="inspect"><div class="pane-label"><span>${icon('point')} 运行现场</span>
 <div class="segments"><button id="brief">精简</button><button id="detail">详细</button></div></div>
 <div class="scene"><div id="narrative" role="status"></div>
 <div class="flow-box" id="flow"></div><div id="watch"></div></div>
 <div class="stdout"><span>输出</span><pre id="out"></pre></div></div>
 </div>
 <div id="history"></div><div id="transport"></div></div>`;
  const motion = traceMotion();
  const player = replay($('#transport'), show),
    input = $<HTMLTextAreaElement>('#stdin'),
    runButton = $<HTMLButtonElement>('#run');
  const editor = new CodeEditor($('.editor'), lang, state.code, {
    onChange: (code) => {
      if (editDraft(state, { code })) invalidate();
    },
    onRun: () => {
      void run();
    },
  });
  const sourceLabel = $('#narrative');
  function status(msg: string) {
    motion.clear();
    sourceLabel.textContent = msg;
    $('#flow').replaceChildren();
    $('#watch').replaceChildren();
    $('#out').textContent = '—';
    $('#history').replaceChildren();
    $('#transport').hidden = true;
    editor.clearHighlight();
    $<HTMLButtonElement>('#brief').disabled = $<HTMLButtonElement>('#detail').disabled = true;
  }
  function invalidate() {
    player.pause();
    if (busy) runtime.cancelActive();
    state.result = undefined;
    state.frameIndex = 0;
    watch = undefined;
    status('代码或输入已改变。点击运行，生成这次执行的时间轴。');
  }
  function show(i: number, scrub: boolean, interval: number) {
    if (!state.result) return;
    const frames = state.result.frames,
      step = mapping.steps[i];
    raw = exact ?? step.to;
    exact = undefined;
    state.frameIndex = raw;
    const f = frames[raw],
      prev = frames[raw - 1];
    const animate = motion.begin(f, i, scrub, interval);
    const repeat = 'repetitions' in step && step.repetitions;
    editor.highlight(f.line, f.phase);
    const active = $('.editor .execution-line')?.getBoundingClientRect(),
      bounds = $('.editor').getBoundingClientRect();
    if (!active || active.top < bounds.top || active.bottom > bounds.bottom) editor.revealLine(f.line);
    sourceLabel.innerHTML = `<div class="mini">第 ${f.line} 行　/　${names[f.kind]}　·　${raw + 1} / ${frames.length} 帧</div>
     <h2>${repeat ? `这段路径重复了 ${repeat} 次` : statement(f)}</h2>
     <p>${describe(f, prev)}</p>`;
    $('#flow').innerHTML = flow(f, prev);
    $('#out').textContent = f.stdout || '—';
    if (state.result.error && raw === frames.length - 1) $('#out').textContent += '\n' + state.result.error;
    const current = $('#flow').querySelector('.scope.lit') as HTMLElement | undefined;
    if (current) {
      const pane = $('#flow');
      pane.scrollLeft = current.offsetLeft + current.offsetWidth - pane.clientWidth + 8;
    }
    $$('[data-scope]').forEach(
      (b) =>
        (b.onclick = () => {
          const scope = f.scopes[+b.dataset.scope!];
          watch = { scope: scope.id, name: scope.variables[+b.dataset.number!].name };
          player.pause();
          watchUI();
        })
    );
    watchUI();
    const start = Math.max(0, Math.min(i - 2, mapping.steps.length - 5));
    $('#history').innerHTML = mapping.steps
      .slice(start, start + 5)
      .map((s, k) => {
        const frame = frames[s.to];
        return `<button data-jump="${k + start}" class="${k + start === i ? 'active' : ''}"><span>${pad(k + start + 1)}</span>${frame.returnValue !== undefined ? '返回 ' + fmt(frame.returnValue) : 'repetitions' in s && s.repetitions ? '重复 ' + s.repetitions + ' 次' : names[frame.kind]}<small>行 ${frame.line}</small></button>`;
      })
      .join('');
    $$('[data-jump]').forEach((e) => (e.onclick = () => player.jump(+e.dataset.jump!)));
    animate?.();
  }
  function watchUI() {
    if (!watch || !state.result) {
      $('#watch').innerHTML = '<span>点击变量，定位它前后两次变化</span>';
      return;
    }
    const key = watch;
    const locate = (dir: -1 | 1) => findVariableChange(state.result!.frames, raw, key.scope, key.name, dir);
    $('#watch').innerHTML = `<button id="unwatch">${icon('x', 15)} ${esc(key.name)}</button>
    <button id="vp" ${locate(-1) < 0 ? 'disabled' : ''}>← 上次变化</button><button id="vn" ${locate(1) < 0 ? 'disabled' : ''}>下次变化 →</button>`;
    $('#unwatch').onclick = () => {
      watch = undefined;
      watchUI();
    };
    $('#vp').onclick = () => goFrame(locate(-1));
    $('#vn').onclick = () => goFrame(locate(1));
  }
  function goFrame(i: number) {
    if (i >= 0) {
      exact = i;
      player.jump(mapping.byFrame[i]);
    }
  }
  function sync() {
    if (!state.result?.frames.length) return;
    $('#transport').hidden = false;
    for (const key of ['brief', 'detail']) {
      const b = $<HTMLButtonElement>('#' + key);
      b.disabled = false;
      b.classList.toggle('active', (state.stepMode === 'detailed') === (key === 'detail'));
      b.setAttribute('aria-pressed', String(b.classList.contains('active')));
    }
    mapping = timeline(state.result.frames, state.stepMode === 'detailed');
    exact = state.frameIndex ?? 0;
    player.load(mapping.steps.length, mapping.byFrame[exact]);
  }
  async function run(initial = false) {
    if (busy) {
      runtime.cancelActive();
      return;
    }
    player.pause();
    busy = true;
    state.result = undefined;
    watch = undefined;
    status('正在运行…');
    runButton.textContent = '停止';
    const code = state.code,
      stdin = input.value;
    const res = await runtime.run({ language: lang, code, input: stdin, files: state.files }, (s) => {
      if (!disposed) sourceLabel.textContent = s;
    });
    if (disposed) return;
    busy = false;
    runButton.innerHTML = icon('play', 15) + ' 运行';
    if (state.code !== code || state.input !== stdin) return;
    if (!res.frames.length) {
      status(res.error || '本次执行未生成快照。');
      return;
    }
    state.result = res;
    const firstReturn = res.frames.findIndex((f) => f.returnValue !== undefined && f.scopes.length > 1);
    state.frameIndex = res.error
      ? res.frames.length - 1
      : initial && l === example && !exercise && firstReturn !== -1
        ? firstReturn
        : 0;
    sync();
  }
  input.oninput = () => {
    if (editDraft(state, { input: input.value })) invalidate();
  };
  $('#original').onclick = () => {
    const base = exercise?.cases[0] ?? l;
    editor.setCode(initialCode(l, source));
    input.value = base.input;
    editDraft(state, { input: base.input, files: base.files });
    invalidate();
  };
  $('#brief').onclick = () => {
    state.stepMode = 'compact';
    sync();
  };
  $('#detail').onclick = () => {
    state.stepMode = 'detailed';
    sync();
  };
  runButton.onclick = () => run();
  $('#language').onchange = () =>
    (location.hash = `#/trace/${$<HTMLSelectElement>('#language').value}/functions`);
  $('#sample').onchange = () => (location.hash = `#/trace/${lang}/${$<HTMLSelectElement>('#sample').value}`);
  if (state.result) sync();
  else if (state.code.trim()) void run(true);
  else status('请先编写代码。');
  return () => {
    disposed = true;
    runtime.cancel();
    player.destroy();
    motion.clear();
    editor.destroy();
  };
}

import { $, $$, esc, icon, focusLesson, pad } from './common.ts';
import {
  getChapter,
  getLesson,
  orderedLessons,
  type CourseLanguage,
  type Lesson,
} from '../src/content/curriculum.ts';
import { verifyExerciseCase, gradeQuiz } from '../src/model/learning.ts';
import { cleanPack, example } from './model.ts';
import {
  controls,
  editDraft,
  initialCode,
  openDraft,
  traceURL,
  activeSource,
  type Source,
} from './program.ts';
import { RuntimeClient } from '../src/runtime/client.ts';
import { CodeEditor } from '../src/ui/editor.ts';
import dome from './dome.png';
import { catalog as renderCatalog, langName } from './catalog.ts';
import { diagram, flight } from './figure.ts';

let pack = cleanPack(),
  draft = cleanPack();
let recently = focusLesson;

const twiceQuiz = [
  {
    prompt: '只留下 int result = twice(n)，删去 printf 会怎样？',
    options: ['得到返回值，屏幕没有输出', '函数无法运行', '屏幕仍会显示返回值'],
    answer: 0,
    explanation: 'return 把值交还给调用处，向屏幕写出这个数的是 printf。',
  },
  {
    prompt: '把 5 传给函数，在函数内给 value 加 1。回到 main 时，n 是多少？',
    options: ['6，因为 value 加了 1', '5，因为形参保存的是副本', '12，因为函数返回 12'],
    answer: 1,
    explanation: 'value 变成了 6，函数返回 12。只有 result 接收了这个返回值，n 仍是 5。',
  },
];
const quizzes = new Map<string, number>();

export function catalog(root: HTMLElement, lang: CourseLanguage, from?: string) {
  const current = from || (recently.startsWith(`#/lesson/${lang}/`) ? recently.split('/').at(-1) : undefined);
  return renderCatalog(root, lang, current);
}
const inlineCode = (text: string) =>
  esc(text).replace(/\b(twice(?:\(n\))?|main|result|printf|value|return|int|n|x)\b/g, '<code>$1</code>');
function paragraph(section: { title: string; body: string }, i: number) {
  return `<section class="reading" id="section-${i}"><h2><span>${pad(i + 1)}</span>${esc(section.title)}</h2><p>${inlineCode(section.body)}</p></section>`;
}
function practice(l: Lesson, lang: CourseLanguage, focus: () => void) {
  const work = openDraft(lang, l, 'exercise');
  const task = l.exercise!;
  const input = $('.practice-code'),
    runtime = new RuntimeClient();
  let stale = false,
    revision = 0;
  async function check() {
    if (stale) return;
    const btn = $<HTMLButtonElement>('#testcase');
    btn.disabled = true;
    const run = ++revision;
    const results = $('#checks'),
      code = editor.code;
    results.textContent = '正在运行…';
    const tested: string[] = [];
    for (const item of task.cases) {
      const out = await runtime.run({ language: lang, code, input: item.input, files: item.files }, (s) => {
        if (!stale && run === revision)
          results.textContent = `第 ${tested.length + 1} / ${task.cases.length} 组　${s}`;
      });
      if (stale || run !== revision) return;
      if (out.error) {
        results.textContent = out.error;
        break;
      }
      const { passed: pass, missingFiles } = verifyExerciseCase(item, out);
      tested.push(
        `<span class="${pass ? 'pass' : 'fail'}">${icon(pass ? 'tick' : 'x', 17)} ${esc(item.name)} · 输入 ${esc(item.input.trim() || '无')}　预期 ${esc(item.output.trim())}　实际 ${esc(out.stdout.trim() || '无输出')}${missingFiles.length ? `　请核对文件 ${esc(missingFiles.join('、'))}` : ''}</span>`
      );
      results.innerHTML = tested.join('');
    }
    btn.disabled = false;
  }
  const stdin = $<HTMLTextAreaElement>('#practice-input');
  const cases = $<HTMLSelectElement>('#practice-case');
  const showInput = () => {
    stdin.value = work.input;
    const i = task.cases.findIndex((t) => t.input === work.input && t.files === work.files);
    cases.value = String(i);
  };
  showInput();
  cases.onchange = () => {
    const item = task.cases[Number(cases.value)];
    if (item) {
      editDraft(work, { input: item.input, files: item.files });
      showInput();
    }
    focus();
  };
  stdin.oninput = () => {
    editDraft(work, { input: stdin.value });
    cases.value = '-1';
    focus();
  };
  const editor = new CodeEditor(input, lang, work.code, {
    label: '练习代码',
    onRun: () => {
      if (!$<HTMLButtonElement>('#testcase').disabled) void check();
    },
    onChange: (code) => {
      revision++;
      editDraft(work, { code });
      focus();
      runtime.cancelActive();
      $('#checks').textContent = '代码已更改，请重新自测。';
      $<HTMLButtonElement>('#testcase').disabled = false;
    },
  });
  $('#testcase').onclick = check;
  $('#clearcase').onclick = () => {
    const first = task.cases[0];
    editDraft(work, { input: first.input, files: first.files });
    showInput();
    editor.setCode(task.starter);
    focus();
  };
  $('.practice-area').addEventListener('focusin', focus);
  return () => {
    stale = true;
    runtime.cancel();
    editor.destroy();
  };
}
export function lesson(root: HTMLElement, lang: CourseLanguage, id: string) {
  const l = getLesson(lang, id)!;
  const special = l === example,
    quizList = special ? twiceQuiz : l.quiz;
  recently = `#/lesson/${lang}/${id}`;
  const all = orderedLessons(lang),
    num = all.indexOf(l) + 1;
  const sections = special ? pack.lessons[0].sections : l.sections,
    task = l.exercise;
  const sampleURL = traceURL(lang, l, 'sample'),
    exerciseURL = traceURL(lang, l, 'exercise');
  document.title = `${l.title} · 代码空间`;
  root.innerHTML = `<div class="page chapter-page">
 <div class="row spread lesson-head"><a href="#/learn/${lang}/${id}" class="plain">${icon('back')} ${langName(lang)}目录</a>
 <span class="subtle">${pad(num)} / ${all.length}　 · 　${l.minutes} 分钟</span></div>
 <div class="reader-grid"><nav aria-label="本课目录" class="outline-index">
 <div class="mini">本课目录</div>
 ${[...sections.map((x) => x.title), '理解检查', ...(task ? ['编程练习'] : [])].map((s, i) => `<button data-part="section-${i}">${esc(s)}</button>`).join('')}
 <a href="${sampleURL}" class="line-link" id="side-trace">${icon('trace')} 打开程序追踪</a></nav>
 <article class="reader"><div class="overline">LESSON　${pad(num)} ${icon('star', 13)} ${esc(getChapter(lang, id)!.title)}</div>
 <h1>${esc(l.title)}</h1>
 <p class="lead">${special ? '' : esc(l.summary)}</p>
 ${special ? diagram() : ''}
 ${sections
   .map(
     (s, i) =>
       paragraph(s, i) +
       (i === 0
         ? `<figure class="specimen"><figcaption><span>${esc(langName(lang))}　/　${esc(l.title)}<small id="modified" hidden>已编辑</small></span><a href="${sampleURL}" class="line-link">逐步运行 ${icon('arrow')}</a></figcaption><div id="specimen"></div>
    <div class="sample-fields"><label class="stdin">标准输入<textarea id="sample-input" rows="1" aria-label="课例标准输入" placeholder="需要输入时在这里填写"></textarea></label><button class="plain" id="restore-sample">${icon('start', 15)} 还原课例</button></div></figure>`
         : '')
   )
   .join('')}
 ${special ? `<blockquote>在回放里找到 <code>result</code> 第一次出现的那一刻，再往前退一步。返回值刚才在哪里？<a href="${sampleURL}" class="line-link">在追踪页修改代码 ${icon('arrow')}</a></blockquote>` : ''}
 <section id="section-${sections.length}" class="reading"><h2><span>${pad(sections.length + 1)}</span>理解检查</h2>
 ${quizList
   .map(
     (quiz, i) => `<div class="quiz"><h3>${i + 1}. ${esc(quiz.prompt)}</h3>
 ${quiz.options.map((opt, j) => `<button data-quiz="${i}" data-choice="${j}"><b>${String.fromCharCode(65 + j)}</b>${esc(opt)}</button>`).join('')}
 <p role="status" id="answer-${i}"></p></div>`
   )
   .join('')}</section>
 ${
   task
     ? `<section class="reading" id="section-${sections.length + 1}"><h2><span>${pad(sections.length + 2)}</span>编程练习</h2><h3>${esc(task.title)}</h3><p>${esc(task.task)}</p><p class="constraints">${esc(task.constraints)}</p>
 <details><summary>需要一点提示</summary>${task.hints.map((h) => `<p>${esc(h)}</p>`).join('')}</details>
 <div class="practice-area"><div class="practice-code"></div>
 <div class="case-fields"><label>追踪用例<select id="practice-case" aria-label="追踪用例"><option disabled value="-1">自定义输入</option>${task.cases.map((t, k) => `<option value="${k}">${esc(t.name)}</option>`).join('')}</select></label><label class="stdin">标准输入<textarea id="practice-input" aria-label="练习标准输入" rows="1" placeholder="输入自定义数据"></textarea></label></div>
 <div class="row practice-actions"><a class="outline" href="${exerciseURL}" id="trace-exercise">${icon('trace')} 追踪我的练习</a><button class="gold" id="testcase" title="依次使用全部公开用例运行程序">${icon('play', 15)} 运行自测</button><button class="plain" id="clearcase">${icon('start')} 重置练习</button></div></div>
 <div id="checks" role="status"></div></section>`
     : ''
 }
 <div class="row spread chapter-bottom"><a href="#/learn/${lang}/${id}" class="plain">${icon('book')} 课程目录</a>
 ${all[num] ? `<a href="#/lesson/${lang}/${all[num].id}" class="line-link">下一课　${esc(all[num].title)} ${icon('arrow')}</a>` : ''}</div>
 </article></div></div>`;
  const headerTrace = $<HTMLAnchorElement>('.menu a[data-trace]');
  function focusProgram(source: Source) {
    activeSource.set(l, source);
    const url = traceURL(lang, l, source);
    headerTrace.href = url;
    $<HTMLAnchorElement>('#side-trace').href = url;
  }
  focusProgram(activeSource.get(l) ?? 'sample');
  let sample = openDraft(lang, l, 'sample');
  const stdin = $<HTMLTextAreaElement>('#sample-input');
  const focusSample = () => focusProgram('sample');
  function refreshSample() {
    const edited = sample.code !== initialCode(l, 'sample');
    $('#modified').hidden = !edited;
    if (special) $('#illustration-note').hidden = !edited;
  }
  refreshSample();
  $('.specimen').addEventListener('focusin', focusSample);
  const code = new CodeEditor($('#specimen'), lang, sample.code, {
    label: '课例源码',
    onChange: (text) => {
      if (editDraft(sample, { code: text })) {
        focusSample();
        refreshSample();
      }
    },
    onRun: () => {
      location.hash = sampleURL;
    },
  });
  stdin.value = sample.input;
  stdin.oninput = () => {
    editDraft(sample, { input: stdin.value });
    focusSample();
  };
  $('#restore-sample').onclick = () => {
    stdin.value = l.input;
    editDraft(sample, { input: l.input });
    code.setCode(initialCode(l, 'sample'));
    focusSample();
  };
  if (special) {
    function update(d: number) {
      controls.n += d;
      const { n, increment } = controls;
      const result = 2 * (n + Number(increment));
      $('.lead').textContent = `把 ${n} 交给一个函数，拿回来的是 ${result}。那么，原来的 ${n} 还在吗？`;
      $('#number').textContent = String(n);
      $('#response').textContent = `n = ${n}　 result = ${result}`;
      $<HTMLButtonElement>('#less').disabled = n <= -9;
      $<HTMLButtonElement>('#more').disabled = n >= 12;
      $('#flight').innerHTML = flight();
      sample = openDraft(lang, l, 'sample');
      if (code.code !== sample.code) code.setCode(sample.code);
      refreshSample();
      stdin.value = sample.input;
    }
    $('#plusOne').onchange = () => {
      controls.increment = $<HTMLInputElement>('#plusOne').checked;
      focusSample();
      update(0);
    };
    $('#less').onclick = () => {
      focusSample();
      update(-1);
    };
    $('#more').onclick = () => {
      focusSample();
      update(1);
    };
    update(0);
  }
  const links = $$('[data-part]');
  const focus = () => {
    let active = 0;
    links.forEach((b, i) => {
      if ($('#' + b.dataset.part).getBoundingClientRect().top < innerHeight * 0.38) active = i;
    });
    links.forEach((b, i) => b.classList.toggle('active', active === i));
  };
  links.forEach((b) => (b.onclick = () => $('#' + b.dataset.part).scrollIntoView({ block: 'start' })));
  focus();
  addEventListener('scroll', focus, { passive: true });
  const answer = (i: number, j: number) => {
    const q = quizList[i],
      good = gradeQuiz([q], [j]).correct === 1,
      res = $('#answer-' + i);
    quizzes.set(recently + '/' + i, j);
    $$(`[data-quiz="${i}"]`).forEach((el, k) => {
      el.classList.toggle('selected', j === k);
      el.setAttribute('aria-pressed', String(j === k));
    });
    res.className = good ? 'pass' : 'fail';
    res.textContent = good ? '答对了。' + q.explanation : '再想一想。' + q.explanation;
  };
  $$('[data-choice]').forEach(
    (b) => (b.onclick = () => answer(Number(b.dataset.quiz), Number(b.dataset.choice)))
  );
  quizList.forEach((_, i) => {
    const j = quizzes.get(recently + '/' + i);
    if (j !== undefined) answer(i, j);
  });
  const done = task ? practice(l, lang, () => focusProgram('exercise')) : undefined;
  return () => {
    code.destroy();
    done?.();
    removeEventListener('scroll', focus);
  };
}

export function studio(root: HTMLElement) {
  let selected = 0;
  root.innerHTML = `<div class="page studio">
 <div class="studio-top row spread"><div><div class="overline">TEACHING STUDIO</div><h1>助教工作台</h1></div>
 <div class="row"><label class="plain import">${icon('upload')} 导入内容包<input id="file" type="file" accept=".json,application/json"></label>
 <button class="outline" id="save">${icon('download')} 导出内容包</button></div></div>
 <div class="row spread"><p class="subtle">C 语言　/　第 12 课　/　函数与返回值</p><span id="notice" role="status">仅在本页会话中编辑</span></div>
 <div class="studio-grid"><div><div class="mini">知识点</div><div id="parts"></div><button class="plain" id="add">${icon('plus')} 新增段落</button></div>
 <form id="editing"><label>小节标题<input id="title" required></label><label>正文<textarea id="text" rows="8" required></textarea></label>
 <div class="row spread"><button type="submit" class="gold">应用并预览 ${icon('arrow')}</button><button type="button" class="plain" id="undo">还原本节</button></div></form>
 <div class="preview-copy"><span class="mini">学生视角　/　实时预览</span><div id="preview"></div><img src="${dome}" alt=""></div></div>
 </div>`;
  const title = $<HTMLInputElement>('#title'),
    body = $<HTMLTextAreaElement>('#text'),
    msg = $('#notice');
  const fields = () => draft.lessons[0].sections;
  function nav() {
    $('#parts').innerHTML = fields()
      .map(
        (p, i) =>
          `<button type="button" data-idx="${i}" class="${i === selected ? 'active' : ''}">${pad(i + 1)}　${esc(p.title || '未命名')}</button>`
      )
      .join('');
    $$('[data-idx]').forEach((b, i) => (b.onclick = () => select(i)));
  }
  function select(i: number) {
    selected = i;
    const data = fields()[i];
    title.value = data.title;
    body.value = data.body;
    nav();
    $('#preview').innerHTML = paragraph(data, i);
    $('#undo').textContent = pack.lessons[0].sections[i] ? '还原本节' : '删除新增段落';
  }
  title.oninput = body.oninput = () => {
    fields()[selected] = { title: title.value, body: body.value };
    nav();
    $('#preview').innerHTML = paragraph(fields()[selected], selected);
    msg.textContent = '草稿已变更，应用后可在课程查看。';
  };
  $('#add').onclick = () => {
    if (fields().length >= 30) {
      msg.textContent = '一课最多 30 个知识点。';
      return;
    }
    fields().push({ title: '', body: '' });
    select(fields().length - 1);
    title.focus();
  };
  $('#undo').onclick = () => {
    const old = pack.lessons[0].sections[selected];
    if (old) fields()[selected] = { ...old };
    else fields().splice(selected, 1);
    select(Math.min(selected, fields().length - 1));
    msg.textContent = '已还原本节。';
  };
  const file = $<HTMLInputElement>('#file');
  file.onchange = async () => {
    const item = file.files?.[0];
    if (!item) return;
    try {
      const imported = cleanPack(JSON.parse(await item.text()));
      draft = imported;
      select(0);
      msg.textContent = '已读入内容包，应用后更新课程预览。';
    } catch (e) {
      msg.textContent = String(e);
    }
    file.value = '';
  };
  $('#save').onclick = () => {
    try {
      const out = cleanPack(draft),
        a = document.createElement('a');
      a.download = '代码空间-函数与返回值.json';
      a.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' }));
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      msg.textContent = '已导出本课内容包。';
    } catch (e) {
      msg.textContent = String(e);
    }
  };
  $('#editing').onsubmit = (e) => {
    e.preventDefault();
    try {
      pack = cleanPack(draft);
      location.hash = focusLesson;
    } catch (err) {
      msg.textContent = String(err);
    }
  };
  select(0);
}

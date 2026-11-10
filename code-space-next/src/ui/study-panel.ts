import type { StudyMaterial } from '../content/study.ts';
import type { Language } from '../types.ts';
import { CodeEditor } from './editor.ts';
import { icon, esc } from './icons.ts';
import { toast } from '../state.ts';
export interface StudyImplementation {
  id: string;
  label: string;
  language: Language;
  code: string;
  caption?: string;
}
export function sourceFooter(source: StudyMaterial['source']) {
  return `<footer class="algorithm-source-credit"><a class="oiwiki-credit" href="${source.url}" target="_blank" rel="noopener noreferrer">${icon('book')}内容来源/思路借鉴-oiwiki${icon('arrow')}</a><div>相关条目：<a href="${source.url}" target="_blank" rel="noopener noreferrer">${esc(source.title)}</a><span>·</span><a href="https://oi-wiki.org/basic/complexity/" target="_blank" rel="noopener noreferrer">复杂度简介</a></div><p>知识结构参考 OI Wiki；本站讲解、自测与演示围绕当前实现自行编排。</p></footer>`;
}
export function mountStudyPanel(
  root: HTMLElement,
  topic: StudyMaterial,
  implementations: () => StudyImplementation[],
  applyExample: () => void
) {
  let tab = 'overview',
    language = implementations()[0].id,
    editor: CodeEditor | undefined,
    checked = false;
  const answers = new Map<number, number>();
  root.innerHTML = `<header class="study-heading"><div>${icon('book')}<span><small>从看见过程，到解释原理</small><h2>学习笔记 · ${topic.name}</h2></span></div><a href="${topic.source.url}" target="_blank" rel="noopener noreferrer">阅读 OI Wiki 原文${icon('arrow')}</a></header><nav class="study-tabs" aria-label="算法学习内容"><button data-study-tab="overview" class="selected" aria-pressed="true">核心思路</button><button data-study-tab="analysis" aria-pressed="false">性质与边界</button><button data-study-tab="code" aria-pressed="false">完整实现</button><button data-study-tab="quiz" aria-pressed="false">自测练习</button></nav><div class="study-content"></div>`;
  const content = root.querySelector<HTMLElement>('.study-content')!;
  function selected() {
    const options = implementations();
    return options.find((option) => option.id === language) || options[0];
  }
  function render() {
    editor?.destroy();
    editor = undefined;
    root.querySelectorAll<HTMLElement>('[data-study-tab]').forEach((button) => {
      const active = button.dataset.studyTab === tab;
      button.classList.toggle('selected', active);
      button.setAttribute('aria-pressed', String(active));
    });
    if (tab === 'overview')
      content.innerHTML = `<section><div class="study-eyebrow">解决什么问题</div><h3>${topic.name}在做什么？</h3><p>${topic.overview}</p>${topic.problem ? `<div class="study-problem"><b>本页任务</b><p>${topic.problem}</p></div>` : ''}<div class="study-prerequisite">${icon('layers')}建议先了解：${topic.prerequisite}</div><ol class="study-process">${topic.steps.map((step, i) => `<li><span>${String(i + 1).padStart(2, '0')}</span><b>${step}</b></li>`).join('')}</ol><div class="algorithm-invariant"><span>${icon('check')}为什么这个过程可靠</span><p>${topic.invariant}</p></div>${topic.applications?.length ? `<div class="study-applications"><h4>竞赛中用在哪里</h4><ul>${topic.applications.map((item) => `<li>${item}</li>`).join('')}</ul></div>` : ''}<div class="study-experiment"><div><small>把说明放回画布中验证</small><h4>${topic.experiment.title}</h4><p>${topic.experiment.observe}</p></div><button class="button quiet" data-study-action="example">加载这个案例${icon('arrow')}</button></div></section>`;
    else if (tab === 'analysis')
      content.innerHTML = `<section><div class="study-eyebrow">复杂度与性质</div><h3>规模增大以后，会发生什么？</h3><div class="complexity-metrics">${topic.metrics.map((metric) => `<div><span>${metric.label}</span><b>${metric.value}</b></div>`).join('')}</div><p>${topic.analysis}</p><div class="stability-note"><span>${topic.propertyLabel}</span><b>${topic.property}</b>${topic.propertyNote ? `<p>${topic.propertyNote}</p>` : ''}</div><h3 class="pitfalls-title">边界与常见误区</h3><ol class="algorithm-pitfalls">${topic.pitfalls.map((item) => `<li>${item}</li>`).join('')}</ol><p class="complexity-footnote">复杂度描述算法本身的增长趋势，不把演示快照、绘制开销或本次输入的操作数当作渐进复杂度。<a href="https://oi-wiki.org/basic/complexity/" target="_blank" rel="noopener noreferrer">阅读复杂度简介${icon('arrow')}</a></p></section>`;
    else if (tab === 'code') {
      const options = implementations(),
        implementation = selected();
      content.innerHTML = `<div class="implementation-heading"><div><div class="study-eyebrow">使用本次演示已应用的输入</div><h3>完整实现</h3></div><button class="button small quiet" data-study-action="copy">复制代码${icon('code')}</button></div><div class="implementation-languages" aria-label="实现语言">${options.map((option) => `<button data-code-language="${option.id}" class="${option.id === implementation.id ? 'selected' : ''}" aria-pressed="${option.id === implementation.id}">${option.label}</button>`).join('')}</div><div class="implementation-editor"></div><p class="implementation-caption">${topic.codeCaption} ${implementation.caption || ''}</p>`;
      editor = new CodeEditor(
        content.querySelector<HTMLElement>('.implementation-editor')!,
        implementation.language,
        implementation.code,
        { readonly: true, label: `${topic.name}的 ${implementation.label} 完整实现` }
      );
    } else renderQuiz();
  }
  function renderQuiz() {
    content.innerHTML = `<div class="study-eyebrow">理解比记住答案更重要</div><h3>用${topic.quiz.length === 3 ? '三个' : topic.quiz.length + '个'}问题检查理解</h3><p>选择答案后查看解释；也可以回到画布，用实际过程验证。</p><form class="algorithm-quiz">${topic.quiz.map((question, i) => `<fieldset><legend><span>${String(i + 1).padStart(2, '0')}</span>${question.question}</legend>${question.choices.map((choice, j) => `<label class="quiz-choice ${checked && question.answer === j ? 'correct' : ''}"><input type="radio" name="question-${i}" value="${j}" ${answers.get(i) === j ? 'checked' : ''}><span>${choice}</span>${checked && question.answer === j ? icon('check') : ''}</label>`).join('')}${checked ? `<div class="quiz-explanation ${answers.get(i) === question.answer ? 'is-correct' : 'is-reconsider'}"><b>${answers.get(i) === question.answer ? '回答正确' : '再想一想'}</b><p>${question.explanation}</p></div>` : ''}</fieldset>`).join('')}<div class="quiz-controls"><button type="submit" class="button primary">检查回答${icon('check')}</button><button type="button" class="button quiet" data-study-action="reset-quiz">重新作答</button><span class="quiz-summary" role="status">${checked ? `本次答对 ${topic.quiz.filter((q, i) => q.answer === answers.get(i)).length} / ${topic.quiz.length} 题` : ''}</span></div><small class="quiz-note">用于个人自查，不计入正式成绩。</small></form>`;
  }
  const click = (event: Event) => {
    const button = (event.target as Element).closest<HTMLElement>('button');
    if (!button) return;
    if (button.dataset.studyTab) {
      tab = button.dataset.studyTab;
      render();
    } else if (
      button.dataset.codeLanguage &&
      implementations().some((i) => i.id === button.dataset.codeLanguage)
    ) {
      language = button.dataset.codeLanguage;
      render();
      root.querySelector<HTMLButtonElement>(`[data-code-language="${language}"]`)?.focus();
    } else if (button.dataset.studyAction === 'example') applyExample();
    else if (button.dataset.studyAction === 'reset-quiz') {
      answers.clear();
      checked = false;
      renderQuiz();
      content.querySelector<HTMLInputElement>('input')?.focus();
    } else if (button.dataset.studyAction === 'copy')
      void navigator.clipboard
        .writeText(selected().code)
        .then(() => toast('已复制当前输入的完整实现。'))
        .catch(() => toast('可以在代码区中全选并复制。'));
  };
  const change = (event: Event) => {
    const input = event.target as HTMLInputElement;
    if (input.type === 'radio' && input.name.startsWith('question-')) {
      answers.set(Number(input.name.slice(9)), Number(input.value));
      if (checked) {
        checked = false;
        renderQuiz();
        content
          .querySelector<HTMLInputElement>(`input[name="${input.name}"][value="${input.value}"]`)
          ?.focus();
      }
    }
  };
  const submit = (event: Event) => {
    if (!(event.target as Element).matches('.algorithm-quiz')) return;
    event.preventDefault();
    const missing = topic.quiz.findIndex((_, i) => !answers.has(i));
    if (missing >= 0) {
      content.querySelector<HTMLElement>('.quiz-summary')!.textContent = '还有题目未选择，请先完成作答。';
      content.querySelector<HTMLInputElement>(`input[name="question-${missing}"]`)?.focus();
      return;
    }
    checked = true;
    renderQuiz();
    content.querySelector<HTMLElement>('.quiz-summary')?.scrollIntoView({ block: 'nearest' });
  };
  root.addEventListener('click', click);
  root.addEventListener('change', change);
  root.addEventListener('submit', submit);
  render();
  return {
    showOverview() {
      tab = 'overview';
      render();
      root.scrollIntoView({
        block: 'start',
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      });
    },
    updateData() {
      if (tab === 'code') render();
    },
    dispose() {
      editor?.destroy();
      root.removeEventListener('click', click);
      root.removeEventListener('change', change);
      root.removeEventListener('submit', submit);
    },
  };
}

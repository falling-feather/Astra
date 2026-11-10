import type { CourseLanguage, Lesson } from '../content/curriculum.ts';
import { readProgress, saveProgress } from '../model/navigation.ts';
import { gradeQuiz } from '../model/learning.ts';
import { esc, icon } from './icons.ts';
import { toast } from '../state.ts';

export function mountQuiz(
  root: HTMLElement,
  language: CourseLanguage,
  lesson: Lesson,
  onRecorded?: () => void
) {
  const key = `${language}:${lesson.id}`,
    saved = readProgress().checks[key]?.quiz;
  const answers: (number | null)[] = lesson.quiz.map((_, i) => saved?.answers[i] ?? null);
  let submitted = !!saved;
  root.innerHTML = `<div class="study-panel-heading"><span class="eyebrow gold">CHECK YOUR UNDERSTANDING</span><h2>解释清楚，再向前一步。</h2><p>检查概念与边界，提交后查看逐题解释。结果只作本机学习记录。</p></div><form class="quiz-form">${lesson.quiz.map((question, i) => `<fieldset class="quiz-question"><legend><span>${String(i + 1).padStart(2, '0')}</span>${esc(question.prompt)}</legend><div class="quiz-options">${question.options.map((option, j) => `<label><input type="radio" name="quiz-${key}-${i}" value="${j}" data-question="${i}" ${answers[i] === j ? 'checked' : ''}><span class="option-letter">${String.fromCharCode(65 + j)}</span><span>${esc(option)}</span></label>`).join('')}</div><div class="quiz-explanation" data-quiz-feedback="${i}" hidden></div></fieldset>`).join('')}<div class="quiz-actions"><button type="submit" class="button gold-button">${icon('check')}检查我的理解</button><span class="quiz-status" role="status"></span></div></form>`;
  const form = root.querySelector<HTMLFormElement>('form')!,
    status = root.querySelector<HTMLElement>('.quiz-status')!;
  function paint() {
    const result = gradeQuiz(lesson.quiz, answers);
    lesson.quiz.forEach((question, i) => {
      const feedback = root.querySelector<HTMLElement>(`[data-quiz-feedback="${i}"]`)!;
      const fieldset = feedback.closest('fieldset')!;
      feedback.hidden = !submitted;
      fieldset.classList.toggle('correct', submitted && result.results[i] === true);
      fieldset.classList.toggle('incorrect', submitted && result.results[i] === false);
      if (submitted)
        feedback.innerHTML = `<b>${result.results[i] === true ? icon('check') + '判断正确' : result.results[i] === null ? '这题尚未作答' : '再想一想'} · 参考选项 ${String.fromCharCode(65 + question.answer)}</b><p>${esc(question.explanation)}</p>`;
    });
    if (submitted)
      status.textContent = `${result.correct}/${result.total} 题正确。${result.correct === result.total ? '请用自己的话解释原因，再继续实践。' : '根据解释回到示例观察，再试一次。'}`;
  }
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    const result = gradeQuiz(lesson.quiz, answers);
    if (result.answered < result.total) {
      status.textContent = `还有 ${result.total - result.answered} 题未作答，请先完成选择。`;
      const first = answers.findIndex((answer) => answer === null);
      root.querySelector<HTMLInputElement>(`[data-question="${first}"]`)?.focus();
      return;
    }
    submitted = true;
    paint();
    const progress = readProgress();
    progress.checks[key] = {
      ...progress.checks[key],
      quiz: { answers: [...answers], correct: result.correct, total: result.total },
    };
    if (!saveProgress(progress)) toast('本次检查已完成，但浏览器未能保存学习记录。');
    onRecorded?.();
  };
  const change = (event: Event) => {
    const input = event.target as HTMLInputElement;
    if (input.dataset.question === undefined) return;
    answers[Number(input.dataset.question)] = Number(input.value);
    submitted = false;
    paint();
    status.textContent = '答案已修改，重新检查后更新本机记录。';
  };
  form.addEventListener('submit', submit);
  form.addEventListener('change', change);
  paint();
  return () => {
    form.removeEventListener('submit', submit);
    form.removeEventListener('change', change);
  };
}

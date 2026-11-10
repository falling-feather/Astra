import {
  getCourse,
  getLesson,
  languageNames,
  type LessonId,
  type CourseLanguage,
} from '../content/curriculum.ts';
import { lessonUrl, readProgress } from '../model/navigation.ts';
import { icon, esc } from '../ui/icons.ts';
import { mountCourseDirectory } from '../ui/course-directory.ts';
import { breadcrumb } from './shared.ts';

export function mountLearn(root: HTMLElement, language: CourseLanguage, selected?: LessonId) {
  const course = getCourse(language);
  const progress = readProgress();
  const recent = progress.last?.language === language ? getLesson(language, progress.last.lesson) : undefined;
  const focus = selected ?? recent?.id ?? course.chapters[0].lessons[0];
  const checked = course.lessons.filter((lesson) => {
    const quiz = progress.checks[`${language}:${lesson.id}`]?.quiz;
    return quiz && quiz.correct === quiz.total;
  }).length;
  const practiced = course.lessons.filter((lesson) => {
    const practice = progress.checks[`${language}:${lesson.id}`]?.practice;
    return practice && practice.passed === practice.total;
  }).length;
  const exercises = course.lessons.filter((lesson) => lesson.exercise).length;
  root.innerHTML = `<section class="course-directory-page page-enter">
    ${breadcrumb([languageNames[language], '课程目录'])}
    <header class="course-directory-hero">
      <div>
        <span class="eyebrow gold">${course.chapters.length} 章 · ${course.lessons.length} 课 · ${exercises} 个编程练习</span>
        <h1>${languageNames[language]} 课程目录</h1>
        <p>${esc(course.description)}</p>
      </div>
      ${recent ? `<a class="button gold-button" href="${lessonUrl(language, recent.id)}">继续上次学习${icon('arrow')}</a>` : ''}
    </header>
    <div class="course-directory-summary">
      <span>理解检查 ${checked}/${course.lessons.length} · 练习自测 ${practiced}/${exercises}</span>
      <details><summary>本课程的学习目标</summary><ul>${course.outcomes.map((goal) => `<li>${esc(goal)}</li>`).join('')}</ul></details>
    </div>
    <div class="course-directory-list"></div>
  </section>`;
  return mountCourseDirectory(
    root.querySelector<HTMLElement>('.course-directory-list')!,
    language,
    focus,
    'page'
  );
}

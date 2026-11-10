import {
  getChapter,
  getCourse,
  getLesson,
  type CourseLanguage,
  type LessonId,
} from '../content/curriculum.ts';
import { lessonUrl, readProgress } from '../model/navigation.ts';
import { esc, icon } from './icons.ts';

export function mountCourseDirectory(
  root: HTMLElement,
  language: CourseLanguage,
  selected: LessonId,
  mode: 'page' | 'drawer'
) {
  const course = getCourse(language);
  const activeChapter = getChapter(language, selected)?.id;
  const progress = readProgress();
  const lastLesson = progress.last?.language === language ? progress.last.lesson : undefined;
  const compact = mode === 'drawer';
  root.innerHTML = `<label class="course-directory-filter">${icon('search')}<input type="search" aria-label="搜索课程目录" placeholder="搜索课程名或知识点"></label><p class="course-directory-count" role="status" hidden></p><nav class="course-directory-chapters" aria-label="课程章节">${course.chapters
    .map((chapter, index) => {
      const active = chapter.id === activeChapter;
      return `<details class="course-directory-chapter" ${active ? 'open' : ''}><summary><span class="directory-chapter-number">${String(index + 1).padStart(2, '0')}</span><span class="directory-chapter-name"><strong>${esc(chapter.title)}</strong>${compact ? '' : `<small>${esc(chapter.description)}</small>`}</span><span class="directory-chapter-count">${chapter.lessons.length} 课</span>${icon('down')}</summary><div class="course-directory-lessons">${chapter.lessons
        .map((id) => {
          const lesson = getLesson(language, id)!;
          const current = id === selected;
          const checked = progress.completed.includes(`${language}:${id}`);
          return `<a class="course-directory-lesson${current ? ' is-current' : ''}" data-course-lesson="${esc(id)}" href="${lessonUrl(language, id)}" ${compact && current ? 'aria-current="page"' : ''}><span class="directory-lesson-label"><strong>${esc(lesson.short)}</strong>${compact ? '' : `<small>${esc(lesson.summary)}</small>`}</span><span class="directory-lesson-meta">${compact && current ? '<small class="current-label">当前课</small>' : !compact && id === lastLesson ? '<small class="current-label">上次学习</small>' : ''}${checked ? `<small class="directory-understood">${icon('check')}已标记理解</small>` : ''}${!compact ? `<small>${lesson.minutes} 分钟</small>` : ''}</span>${icon('arrow')}</a>`;
        })
        .join('')}</div></details>`;
    })
    .join('')}</nav>`;

  const input = root.querySelector<HTMLInputElement>('input[type="search"]')!;
  const status = root.querySelector<HTMLElement>('.course-directory-count')!;
  const chapters = Array.from(root.querySelectorAll<HTMLDetailsElement>('.course-directory-chapter'));
  let expanded: boolean[] | undefined;
  const filter = () => {
    const terms = input.value.normalize('NFKC').trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
    if (terms.length && !expanded) expanded = chapters.map((chapter) => chapter.open);
    let total = 0;
    for (const [index, chapter] of chapters.entries()) {
      const chapterTitle = course.chapters[index].title;
      let matches = 0;
      for (const link of chapter.querySelectorAll<HTMLAnchorElement>('[data-course-lesson]')) {
        const lesson = getLesson(language, link.dataset.courseLesson)!;
        const text = [chapterTitle, lesson.title, lesson.summary, ...lesson.objectives]
          .join(' ')
          .normalize('NFKC')
          .toLocaleLowerCase();
        link.hidden = !terms.every((term) => text.includes(term));
        if (!link.hidden) matches++;
      }
      chapter.hidden = matches === 0;
      if (terms.length) chapter.open = matches > 0;
      else if (expanded) chapter.open = expanded[index];
      total += matches;
    }
    if (!terms.length) expanded = undefined;
    status.hidden = !terms.length;
    status.textContent = total ? `找到 ${total} 节课` : '没有找到匹配的课程，可以换一个关键词。';
  };
  input.addEventListener('input', filter);
  return () => input.removeEventListener('input', filter);
}

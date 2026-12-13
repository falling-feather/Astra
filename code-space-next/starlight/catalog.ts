import {
  getCourse,
  getChapter,
  getLesson,
  languageNames,
  orderedLessons,
  type CourseLanguage,
} from '../src/content/curriculum.ts';
import { readProgress, lessonUrl, type Progress } from '../src/model/navigation.ts';
import { esc, icon, pad } from './common.ts';
export const langName = (lang: CourseLanguage) => (lang === 'c' ? 'C 语言' : languageNames[lang]);
const orbit = `<svg viewBox="0 0 340 126" aria-hidden="true" class="constellation"><g fill="none" stroke="currentColor"><path d="M2 108Q105-8 336 51" stroke-dasharray="2 6"/><path d="m25 95 58-23 49-51 47 38 61-26 53 42-114-16-44 44-52-31" opacity=".62"/>${[
  [25, 95],
  [83, 72],
  [132, 21],
  [179, 59],
  [240, 33],
  [293, 75],
  [135, 103],
]
  .map(
    ([x, y], i) =>
      `<g transform="translate(${x} ${y})"><circle r="${i === 3 ? 15 : 7}" opacity=".45"/><path d="m0 -8 1.5 6.5L8 0 1.5 1.5 0 8 -1.5 1.5 -8 0 -1.5 -1.5Z" fill="currentColor"/></g>`
  )
  .join('')}</g></svg>`;
export function catalog(
  root: HTMLElement,
  lang: CourseLanguage,
  from?: string,
  progress: Progress = readProgress()
) {
  const recent = progress.last?.language === lang ? progress.last.lesson : undefined;
  const current = from || recent;
  const completed = (lesson: string) => progress.completed.includes(`${lang}:${lesson}`);
  const $ = <T extends HTMLElement = HTMLElement>(sel: string) => root.querySelector<T>(sel)!;
  const $$ = (sel: string) => Array.from(root.querySelectorAll<HTMLElement>(sel));
  const course = getCourse(lang),
    all = orderedLessons(lang);
  const chapterId = getChapter(lang, current ?? '') || course.chapters[0];
  const passed = all.filter(
    (l) => progress.checks[lang + ':' + l.id]?.quiz?.correct === l.quiz.length
  ).length;
  const done = all.filter(
    (l) => l.exercise && progress.checks[lang + ':' + l.id]?.practice?.passed === l.exercise.cases.length
  ).length;
  let active = course.chapters.indexOf(chapterId);
  root.innerHTML = `<div class="page catalog">
 <div class="catalog-head row spread"><div><div class="overline">COURSES ${icon('star', 12)} ${lang.toUpperCase()}</div><h1>课程目录</h1></div>
 <div class="lang-selector row">${(['c', 'python', 'java'] as const).map((l) => `<a class="${l === lang ? 'active' : ''}" href="#/learn/${l}">${langName(l)}</a>`).join('')}</div>
 <label class="searchbox">${icon('search')}<input id="search" type="search" aria-label="搜索本门课程" placeholder="搜索课名或知识点"></label></div>
 <div class="ledger row spread">
 <details><summary>课程目标</summary><p>${esc(course.description)}</p><ul>${course.outcomes.map((s) => `<li>${esc(s)}</li>`).join('')}</ul></details>
 <span>理解检查 ${passed} / ${all.length}　练习自测 ${done} / ${all.filter((l) => l.exercise).length}</span>
 ${recent ? `<a class="line-link" href="${lessonUrl(lang, recent)}">继续学习 · ${esc(getLesson(lang, recent)!.short)} ${icon('arrow')}</a>` : ''}</div>
 <div class="book-grid"><aside class="chapters"><div class="mini">${langName(lang)}　/　${course.chapters.length} 章 · ${all.length} 课</div>
 <div class="chapter-list">${course.chapters.map((c, i) => `<button data-ch="${i}"><span>${pad(i + 1)}</span>${esc(c.title)}</button>`).join('')}</div></aside>
 <section class="lesson-list" id="lessons" aria-live="polite"></section></div></div>`;
  const search = $<HTMLInputElement>('#search');
  function show() {
    const ch = course.chapters[active],
      q = search.value.normalize('NFKC').trim().toLowerCase();
    const found = all.filter((l) =>
      q
        ? q
            .split(/\s+/)
            .every((term) =>
              [getChapter(lang, l.id)?.title, l.title, l.summary, ...l.objectives]
                .join(' ')
                .normalize('NFKC')
                .toLowerCase()
                .includes(term)
            )
        : ch.lessons.includes(l.id)
    );
    $$('[data-ch]').forEach((el, i) => {
      el.classList.toggle('active', i === active && !q);
      el.setAttribute('aria-pressed', String(i === active && !q));
    });
    $('#lessons').innerHTML =
      `<div class="chapter-head">${orbit}<div class="overline">${q ? `${found.length} 项匹配` : 'CHAPTER　' + pad(active + 1)}</div>
    <h2>${q ? '搜索结果' : esc(ch.title)}</h2><p>${q ? (found.length ? '匹配的课程' : '换一个关键词试试，或选择左侧章节。') : esc(ch.description)}</p></div>
    ${found
      .map((l) => {
        const href = lessonUrl(lang, l.id);
        return `<a class="lesson-row ${l.id === current ? 'current is-current' : ''}" data-course-lesson="${esc(l.id)}" href="${href}">
     <span class="numeral">${pad(all.indexOf(l) + 1)}</span><div><h3>${esc(l.title)} ${l.id === recent ? icon('star', 14) : ''}</h3>
     <p>${lang === 'c' && l.id === 'functions' ? '一个值传入函数，又怎样回到调用它的那一行？' : esc(l.summary)}</p></div><small>${completed(l.id) ? '已理解 · ' : ''}${l.minutes} 分钟</small>${icon('arrow', 22)}</a>`;
      })
      .join('')}
    ${
      !q
        ? `<div class="row spread chapter-bottom"><button class="plain" id="last" ${!active ? 'disabled' : ''}>${icon('back')} 上一章</button>
     <button class="plain" id="following" ${active === course.chapters.length - 1 ? 'disabled' : ''}>下一章 ${icon('arrow')}</button></div>`
        : ''
    }`;
    if (!q) {
      $('#last').onclick = () => pick(active - 1);
      $('#following').onclick = () => pick(active + 1);
    }
  }
  function pick(i: number) {
    active = i;
    search.value = '';
    show();
    if (scrollY > 100) scrollTo(0, 0);
  }
  search.oninput = show;
  $$('[data-ch]').forEach((b, i) => (b.onclick = () => pick(i)));
  show();
}

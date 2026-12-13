import { home } from '../../starlight/clock.ts';
import type { Sky } from '../../starlight/sky.ts';
import { directoryUrl, lessonUrl, readProgress } from '../model/navigation.ts';
import { getLesson, languageNames } from '../content/curriculum.ts';

export function mountHome(root: HTMLElement, sky: Sky) {
  const dispose = home(root, sky);
  const { last } = readProgress();
  if (last) {
    const lesson = getLesson(last.language, last.lesson)!;
    const start = root.querySelector<HTMLAnchorElement>('.cta .gold')!;
    start.href = lessonUrl(last.language, last.lesson);
    start.firstChild!.textContent = '继续学习 ';
    start.title = languageNames[last.language] + ' · ' + lesson.title;
    root.querySelector<HTMLAnchorElement>('.cta .line-link')!.href = directoryUrl(last.language, last.lesson);
  }
  return dispose;
}

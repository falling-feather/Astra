import './styles/base.css';
import '../starlight/base.css';
import '../starlight/pages.css';
import './styles/course.css';
import './styles/workspace.css';
import './styles/algorithm.css';
import './styles/algorithm-study.css';
import './styles/data-flow.css';
import './styles/contest.css';
import './styles/memory.css';
import './styles/college.css';
import './styles/directory.css';
import './styles/teaching-studio.css';
import './styles/code-ai.css';
import { parseRoute, directoryUrl } from './model/navigation.ts';
import { isContestId } from './contest/types.ts';
import '../starlight/replay-motion.css';
import './styles/observatory.css';
import './styles/reader.css';
import './styles/playback.css';
import './styles/atlas.css';
import { esc } from './ui/icons.ts';
import { mountMast } from '../starlight/mast.ts';
import { makeSky } from '../starlight/sky.ts';

const app = document.getElementById('app')!;
const astraUrl = import.meta.env.VITE_ASTRA_URL || 'http://127.0.0.1:5173/observatory.html#galaxy=code';
const mast = mountMast(import.meta.env.VITE_CODE_SPACE_HOME_URL || '#/', astraUrl);
const outlet = mast.root,
  sky = makeSky();
const traceLink = app.querySelector<HTMLAnchorElement>('[data-trace]')!;
const courseLink = app.querySelector<HTMLAnchorElement>('.menu a:nth-child(2)')!;
history.scrollRestoration = 'manual';
let dispose: (() => void) | undefined;
let navigationGeneration = 0;
let previous: ReturnType<typeof parseRoute> | undefined;
let readingPosition = 0;
let runRequest = '';
outlet.addEventListener('click', (event) => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.defaultPrevented) return;
  runRequest = (event.target as Element).closest<HTMLAnchorElement>('a[data-run-trace]')?.hash || '';
});
async function navigate(focusContent = false) {
  const generation = ++navigationGeneration;
  dispose?.();
  dispose = undefined;
  const route = parseRoute(location.hash);
  const requested = runRequest === location.hash && !!runRequest;
  runRequest = '';
  if (previous?.page === 'lesson') readingPosition = window.scrollY;
  const returning =
    route.page === 'lesson' &&
    previous?.page === 'trace' &&
    previous.language === route.language &&
    previous.lesson === route.lesson
      ? (previous.source ?? 'sample')
      : undefined;
  previous = route;
  outlet.setAttribute('aria-busy', 'true');
  app.dataset.page = document.body.dataset.page = route.page;
  mast.select(
    route.page === 'home'
      ? 0
      : route.page === 'trace'
        ? 2
        : route.page === 'assistant'
          ? 4
          : route.page === 'algorithms' || route.page === 'algorithm-index'
            ? 3
            : 1
  );
  if (route.page !== 'home') sky.mode(false);
  if (route.page === 'learn' || route.page === 'lesson') courseLink.href = directoryUrl(route.language);
  if (route.page === 'trace') traceLink.href = location.hash;
  if (route.page === 'learn') traceLink.href = `#/trace/${route.language}/${route.lesson ?? 'functions'}`;
  outlet.replaceChildren();
  try {
    if (route.page === 'home') {
      const view = await import('./views/home.ts');
      if (generation !== navigationGeneration) return;
      dispose = view.mountHome(outlet, sky);
    } else if (route.page === 'assistant') {
      const view = await import('./views/assistant.ts');
      if (generation !== navigationGeneration) return;
      dispose = view.mountAssistant(outlet);
    } else if (route.page === 'learn') {
      const view = await import('./views/learn.ts');
      if (generation !== navigationGeneration) return;
      view.mountLearn(outlet, route.language, route.lesson);
    } else if (route.page === 'lesson') {
      const view = await import('./views/lesson.ts');
      if (generation !== navigationGeneration) return;
      dispose = view.mountLesson(outlet, route.language, route.lesson, returning);
    } else if (route.page === 'trace') {
      const view = await import('./views/trace.ts');
      if (generation !== navigationGeneration) return;
      dispose = view.mountTrace(outlet, route.language, route.lesson, route.source, requested);
    } else if (route.page === 'missing') {
      outlet.innerHTML = `<section class="route-error"><h1>没有找到这节课程</h1><p>${esc(route.lesson)} 不在当前语言的学习目录中。</p><a class="button primary" href="${directoryUrl(route.language)}">查看完整目录</a></section>`;
    } else if (route.page === 'algorithm-index') {
      const view = await import('./views/algorithm-index.ts');
      if (generation !== navigationGeneration) return;
      dispose = view.mountAlgorithmIndex(outlet, route.missing);
    } else if (route.page === 'algorithms') {
      const id = route.algorithm;
      if (isContestId(id)) {
        const view = await import('./views/contest.ts');
        if (generation !== navigationGeneration) return;
        dispose = view.mountContest(outlet, id);
      } else {
        const view = await import('./views/algorithms.ts');
        if (generation !== navigationGeneration) return;
        dispose = view.mountAlgorithms(outlet, id);
      }
    }
  } catch (error) {
    if (generation !== navigationGeneration) return;
    console.error('CodeSpace page could not be mounted', error);
    outlet.innerHTML =
      '<div class="route-error"><h1>学习内容未能载入</h1><p>请检查本地服务，或刷新后重试。</p><a class="button primary" href="#/">返回代码空间</a></div>';
  }
  outlet.setAttribute('aria-busy', 'false');
  const heading = outlet.querySelector('h1')?.textContent?.trim();
  document.title =
    route.page === 'home'
      ? '代码空间 · 星序 Astra'
      : `${route.page === 'trace' ? '程序追踪' : heading || '学习内容'} · 代码空间`;
  window.scrollTo({ top: returning ? readingPosition : 0, behavior: 'instant' });
  if (returning) {
    const target = outlet.querySelector<HTMLElement>(
      returning === 'exercise' ? '#panel-exercise' : '#panel-observe'
    );
    const r = target?.getBoundingClientRect();
    if (r && (r.top > innerHeight - 80 || r.bottom < 80))
      target?.scrollIntoView({ block: 'start', behavior: 'instant' });
  }
  const directoryPosition =
    route.page === 'learn' && route.lesson
      ? outlet.querySelector<HTMLElement>('.lesson-row.is-current')
      : null;
  directoryPosition?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  if (focusContent) (directoryPosition ?? outlet).focus({ preventScroll: true });
}
window.addEventListener('hashchange', () => void navigate(true));
window.addEventListener('pagehide', () => dispose?.(), { once: true });
window.addEventListener('pageshow', (event) => {
  if (event.persisted) navigate();
});
document.querySelector('.skip-link')!.addEventListener('click', (event) => {
  event.preventDefault();
  outlet.focus();
});
navigate();

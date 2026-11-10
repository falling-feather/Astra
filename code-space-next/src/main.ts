import './styles/base.css';
import './styles/home.css';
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
import { icon, esc } from './ui/icons.ts';

const app = document.getElementById('app')!;
const astraUrl = import.meta.env.VITE_ASTRA_URL || 'http://127.0.0.1:5173/observatory.html#galaxy=code';
const codeSpaceHomeUrl =
  import.meta.env.VITE_CODE_SPACE_HOME_URL || (import.meta.env.DEV ? 'http://127.0.0.1:5189/' : '#/');
app.innerHTML = `<header class="app-header"><a class="brand" href="${esc(codeSpaceHomeUrl)}" aria-label="代码空间首页">${icon('star')}<span>ASTRA</span><i>/</i><strong>代码空间</strong></a><nav class="primary-nav" aria-label="主导航"><a href="${directoryUrl('python')}" data-nav="python">Python</a><a href="${directoryUrl('c')}" data-nav="c">C</a><a href="${directoryUrl('java')}" data-nav="java">Java</a><span class="nav-separator"></span><a href="#/trace/c/functions" data-nav="trace">程序追踪</a><a href="#/algorithms" data-nav="algorithms">算法空间</a><a href="#/assistant" data-nav="assistant">助教工作台</a></nav><a class="return-astra" href="${esc(astraUrl)}">返回星序${icon('arrow')}</a></header><main id="main-content" tabindex="-1"></main>`;
const outlet = document.getElementById('main-content')!;
let dispose: (() => void) | undefined;
let navigationGeneration = 0;
async function navigate(focusContent = false) {
  const generation = ++navigationGeneration;
  dispose?.();
  dispose = undefined;
  const route = parseRoute(location.hash);
  outlet.setAttribute('aria-busy', 'true');
  app.dataset.page = route.page;
  for (const element of app.querySelectorAll<HTMLAnchorElement>('[data-nav]')) {
    const selected =
      route.page === 'algorithms' || route.page === 'algorithm-index'
        ? element.dataset.nav === 'algorithms'
        : route.page === 'assistant'
          ? element.dataset.nav === 'assistant'
          : route.page === 'trace'
            ? element.dataset.nav === 'trace'
            : route.page === 'learn' || route.page === 'lesson'
              ? element.dataset.nav === route.language
              : false;
    element.classList.toggle('active', selected);
    if (selected)
      element.setAttribute(
        'aria-current',
        route.page === 'lesson' || route.page === 'algorithms' ? 'location' : 'page'
      );
    else element.removeAttribute('aria-current');
  }
  try {
    if (route.page === 'home') {
      const view = await import('./views/home.ts');
      if (generation !== navigationGeneration) return;
      dispose = view.mountHome(outlet);
    } else if (route.page === 'assistant') {
      const view = await import('./views/assistant.ts');
      if (generation !== navigationGeneration) return;
      dispose = view.mountAssistant(outlet);
    } else if (route.page === 'learn') {
      const view = await import('./views/learn.ts');
      if (generation !== navigationGeneration) return;
      dispose = view.mountLearn(outlet, route.language, route.lesson);
    } else if (route.page === 'lesson') {
      const view = await import('./views/lesson.ts');
      if (generation !== navigationGeneration) return;
      dispose = view.mountLesson(outlet, route.language, route.lesson);
    } else if (route.page === 'trace') {
      const view = await import('./views/trace.ts');
      if (generation !== navigationGeneration) return;
      dispose = view.mountTrace(outlet, route.language, route.lesson);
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
  window.scrollTo({ top: 0, behavior: 'instant' });
  const directoryPosition =
    route.page === 'learn' && route.lesson
      ? outlet.querySelector<HTMLElement>('.course-directory-lesson.is-current')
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

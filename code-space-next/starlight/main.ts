import './base.css';
import './pages.css';
import './work.css';
import { $, paths } from './common.ts';
import { mountMast } from './mast.ts';
import { makeSky } from './sky.ts';
import { home } from './clock.ts';
import { parseRoute } from '../src/model/navigation.ts';
import { catalog, lesson, studio } from './courses.ts';
import { trace } from './trace.ts';
import { algorithm } from './algorithms.ts';

const mast = mountMast(),
  root = mast.root,
  sky = makeSky();
let dispose: (() => void) | void;
let lastPage = '',
  backLink = '',
  backY = 0;
function mount() {
  const route = parseRoute(location.hash),
    name = route.page;
  if (document.body.dataset.page === 'lesson') {
    backY = scrollY;
    backLink = lastPage;
  }
  const resume = name === 'lesson' && document.body.dataset.page === 'trace' && backLink === location.hash;
  const returnToPractice =
    name === 'lesson' && document.body.dataset.page === 'trace' && lastPage.endsWith('/exercise');
  lastPage = location.hash;
  dispose?.();
  document.body.dataset.page = name;
  $<HTMLAnchorElement>('[data-trace]').href = paths[2][0];
  const tab =
    name === 'home'
      ? 0
      : name === 'learn' || name === 'lesson' || name === 'missing'
        ? 1
        : name === 'trace'
          ? 2
          : name === 'assistant'
            ? 4
            : 3;
  mast.select(tab);
  document.title = `${tab === 0 ? '' : paths[tab][1] + ' · '}代码空间 · 星序`;
  root.replaceChildren();
  window.scrollTo(0, 0);
  root.style.animation = 'none';
  void root.offsetWidth;
  root.style.animation = '';
  if (name !== 'home') sky.mode(false);
  switch (name) {
    case 'home':
      dispose = home(root, sky);
      break;
    case 'lesson':
      dispose = lesson(root, route.language, route.lesson);
      break;
    case 'trace':
      dispose = trace(root, route.language, route.lesson);
      break;
    case 'assistant':
      dispose = studio(root);
      break;
    case 'learn':
      dispose = catalog(root, route.language, route.lesson);
      break;
    case 'missing':
      dispose = catalog(root, route.language);
      break;
    default:
      dispose = algorithm(root, name === 'algorithms' ? route.algorithm : 'dfs');
  }
  if (resume) window.scrollTo(0, backY);
  if (returnToPractice) {
    const exercise = root.querySelector('.practice-area');
    const rect = exercise?.getBoundingClientRect();
    if (rect && (rect.top >= innerHeight - 100 || rect.bottom < 100))
      exercise?.scrollIntoView({ block: 'start' });
  }
}
history.scrollRestoration = 'manual';
window.addEventListener('hashchange', mount);
mount();

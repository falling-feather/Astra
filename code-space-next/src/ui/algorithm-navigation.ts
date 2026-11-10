import {
  algorithmDirectory,
  directoryGroups,
  matchesAlgorithm,
  type AlgorithmKey,
} from '../content/algorithm-directory.ts';
import { icon, esc } from './icons.ts';
import { mountDirectoryDrawer } from './directory-drawer.ts';

export function mountAlgorithmDrawer(root: HTMLElement, active: AlgorithmKey) {
  return mountDirectoryDrawer(root, '快速切换算法', (panel) => {
    panel.innerHTML = algorithmNavigation(active);
    return bindAlgorithmNavigation(panel, active);
  });
}

function algorithmNavigation(active: AlgorithmKey) {
  const current = algorithmDirectory.find((t) => t.id === active);
  return `<a class="directory-overview-link" href="#/algorithms">${icon('book')}查看全部 ${algorithmDirectory.length} 个主题${icon('arrow')}</a><label class="directory-filter">${icon('search')}<input type="search" class="algorithm-nav-search" aria-label="检索算法目录" placeholder="DFS、背包、最短路…"></label><div class="directory-nav">${directoryGroups
    .map(
      (group) =>
        `<details class="directory-group" data-directory-group="${group.name}" ${current?.group === group.name ? 'open' : ''}><summary>${icon(group.icon)}<span>${group.name}</span><small>${algorithmDirectory.filter((t) => t.group === group.name).length}</small>${icon('down')}</summary><nav aria-label="${group.name}">${algorithmDirectory
          .filter((t) => t.group === group.name)
          .map(
            (topic) =>
              `<a href="#/algorithms/${topic.id}" class="${topic.id === active ? 'selected' : ''}" data-topic-id="${topic.id}" ${topic.id === active ? 'aria-current="page"' : ''}><span>${esc(topic.name)}</span><small>${topic.level}</small></a>`
          )
          .join('')}</nav></details>`
    )
    .join(
      ''
    )}</div><div class="directory-empty" role="status" hidden>没有匹配主题，可试试中文名、英文缩写或用途。</div>`;
}
function bindAlgorithmNavigation(root: HTMLElement, active: AlgorithmKey) {
  const current = algorithmDirectory.find((t) => t.id === active);
  const input = root.querySelector<HTMLInputElement>('.algorithm-nav-search');
  if (!input) return () => {};
  const onInput = () => {
    const query = input.value;
    let count = 0;
    root.querySelectorAll<HTMLElement>('[data-topic-id]').forEach((link) => {
      const entry = algorithmDirectory.find((t) => t.id === link.dataset.topicId)!;
      link.hidden = !matchesAlgorithm(entry, query);
      if (!link.hidden) count++;
    });
    root.querySelectorAll<HTMLDetailsElement>('[data-directory-group]').forEach((group) => {
      const visible = Array.from(group.querySelectorAll<HTMLElement>('[data-topic-id]')).some(
        (link) => !link.hidden
      );
      group.hidden = !visible;
      if (query.trim()) group.open = visible;
      else group.open = group.dataset.directoryGroup === current?.group;
    });
    root.querySelector<HTMLElement>('.directory-empty')!.hidden = count > 0;
  };
  input.addEventListener('input', onInput);
  return () => input.removeEventListener('input', onInput);
}

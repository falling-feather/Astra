import { algorithmDirectory, directoryGroups, matchesAlgorithm } from '../content/algorithm-directory.ts';
import { icon, esc } from '../ui/icons.ts';
export function mountAlgorithmIndex(root: HTMLElement, missing?: string) {
  let category = '全部',
    level = '全部',
    query = '';
  root.innerHTML = `<section class="algorithm-index page-enter"><div class="index-kicker">${icon('star')}ALGORITHM ATLAS</div><div class="index-heading"><div><h1>算法空间</h1><p>${algorithmDirectory.length} 个可交互主题。选一组输入，逐步观察算法如何得到答案。</p></div><a class="button gold-button" href="#/algorithms/dfs">从 DFS 开始${icon('arrow')}</a></div>${missing ? `<div class="notice-inline">没有找到主题“${esc(missing)}”，可以在目录中检索。</div>` : ''}<div class="index-featured"><a href="#/algorithms/dfs"><span>01 / 搜索如何前进</span><h2>DFS ${icon('arrow')} BFS</h2><p>同一张图，看栈的回退与队列的分层。</p><svg class="featured-network" aria-hidden="true" viewBox="0 0 140 110"><path d="M20 22 100 32 110 90 42 85 20 22 110 90M42 85 100 32"/><circle cx="20" cy="22" r="8"/><circle cx="100" cy="32" r="8"/><circle cx="110" cy="90" r="8"/><circle cx="42" cy="85" r="8"/></svg></a><a href="#/algorithms/knapsack"><span>02 / 状态怎样转移</span><h2>0/1 背包${icon('arrow')}</h2><p>标亮来源格，解释选与不选。</p><div class="featured-grid" aria-hidden="true">${Array.from({ length: 12 }, (_, i) => `<i class="${[3, 7, 10].includes(i) ? 'active' : ''}"></i>`).join('')}</div></a><a href="#/algorithms/segment-tree"><span>03 / 关系怎样组织</span><h2>线段树${icon('arrow')}</h2><p>沿树修改、拆分区间、合并贡献。</p><svg class="featured-tree" aria-hidden="true" viewBox="0 0 140 110"><path d="M70 25 27 65M70 25 113 65M27 65 14 102M27 65 48 102M113 65 92 102M113 65 128 102"/><rect x="47" y="12" width="46" height="24" rx="4"/><rect x="7" y="57" width="40" height="21" rx="3"/><rect x="93" y="57" width="40" height="21" rx="3"/><text x="70" y="28" text-anchor="middle">[0,5]</text><text x="27" y="71" text-anchor="middle">[0,2]</text><text x="113" y="71" text-anchor="middle">[3,5]</text></svg></a></div><div class="index-searchbar"><label>${icon('search')}<input type="search" class="index-search" aria-label="搜索竞赛算法" placeholder="算法名称、DFS / BFS、状态转移、区间查询…"></label><label class="index-level">难度<select aria-label="筛选算法难度"><option>全部</option><option>入门</option><option>进阶</option><option>提高</option></select></label><span class="index-result-count"></span></div><nav class="index-categories" aria-label="算法分类"><button class="selected" data-category="全部" aria-pressed="true">全部 ${algorithmDirectory.length}</button>${directoryGroups.map((group) => `<button data-category="${group.name}" aria-pressed="false">${group.name} <small>${algorithmDirectory.filter((t) => t.group === group.name).length}</small></button>`).join('')}</nav><div class="index-topic-results"></div><div class="index-learning-path"><div><span class="eyebrow gold">建议学习路线</span><h2>先建立模型，再逐步组合。</h2></div><div><a href="#/algorithms/prefix-sum">基础方法与复杂度</a>${icon('arrow')}<a href="#/algorithms/bfs">搜索与图</a>${icon('arrow')}<a href="#/algorithms/knapsack">DP 与结构</a>${icon('arrow')}<a href="#/algorithms/kmp">字符串与数论</a></div></div><footer class="algorithm-source-credit"><a class="oiwiki-credit" href="https://oi-wiki.org/" target="_blank" rel="noopener noreferrer">${icon('book')}内容来源/思路借鉴-oiwiki${icon('arrow')}</a><p>本目录已实现的主题均有独立输入与实际步骤；更多专题可以继续查阅 OI Wiki 原文。</p></footer></section>`;
  const results = root.querySelector<HTMLElement>('.index-topic-results')!;
  function paint() {
    const topics = algorithmDirectory.filter(
      (t) =>
        (category === '全部' || t.group === category) &&
        (level === '全部' || t.level === level) &&
        matchesAlgorithm(t, query)
    );
    root.querySelector<HTMLElement>('.index-result-count')!.textContent = `${topics.length} 个主题`;
    results.innerHTML = topics.length
      ? `<div class="index-topic-grid">${topics
          .map(
            (t) =>
              `<a class="index-topic-card" data-order="${String(algorithmDirectory.indexOf(t) + 1).padStart(2, '0')}" href="#/algorithms/${t.id}"><div><span>${t.group}</span><small class="level-${t.level}">${t.level}</small></div><h3>${t.name}${icon('arrow')}</h3><p>${t.overview}</p><div class="topic-tags">${t.tags
                .slice(0, 3)
                .map((tag) => `<span>${tag}</span>`)
                .join('')}</div></a>`
          )
          .join('')}</div>`
      : `<div class="index-empty">${icon('search')}<h2>没有找到匹配主题</h2><p>试试“BFS”“图”“背包”或清除筛选。</p><button class="button quiet" data-reset-search>清除筛选</button></div>`;
  }
  const click = (event: Event) => {
    const button = (event.target as Element).closest<HTMLElement>('button');
    if (!button) return;
    if (button.dataset.category) {
      category = button.dataset.category;
      root.querySelectorAll<HTMLElement>('[data-category]').forEach((el) => {
        const active = el === button;
        el.classList.toggle('selected', active);
        el.setAttribute('aria-pressed', String(active));
      });
      paint();
    } else if (button.hasAttribute('data-reset-search')) {
      category = '全部';
      level = '全部';
      query = '';
      root.querySelector<HTMLInputElement>('.index-search')!.value = '';
      root.querySelector<HTMLSelectElement>('select')!.value = '全部';
      root.querySelectorAll<HTMLElement>('[data-category]').forEach((el) => {
        const active = el.dataset.category === '全部';
        el.classList.toggle('selected', active);
        el.setAttribute('aria-pressed', String(active));
      });
      paint();
    }
  };
  const input = (event: Event) => {
    if ((event.target as HTMLElement).classList.contains('index-search')) {
      query = (event.target as HTMLInputElement).value;
      paint();
    }
  };
  const change = () => {
    level = root.querySelector<HTMLSelectElement>('select')!.value;
    paint();
  };
  root.addEventListener('click', click);
  root.addEventListener('input', input);
  const select = root.querySelector('select')!;
  select.addEventListener('change', change);
  paint();
  return () => {
    root.removeEventListener('click', click);
    root.removeEventListener('input', input);
    select.removeEventListener('change', change);
  };
}

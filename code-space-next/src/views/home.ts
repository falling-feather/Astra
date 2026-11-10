import { getCourse, getLesson, type CourseLanguage } from '../content/curriculum.ts';
import { readProgress, lessonUrl, directoryUrl } from '../model/navigation.ts';
import { icon, esc } from '../ui/icons.ts';

export function mountHome(root: HTMLElement) {
  const progress = readProgress();
  const language = progress.last?.language || 'c';
  const { chapters } = getCourse(language);
  const lesson = getLesson(language, progress.last?.lesson || 'output')!;
  const current = chapters.findIndex((c) => c.lessons.includes(lesson.id));
  const pathStart = Math.min(Math.max(0, current - 1), Math.max(0, chapters.length - 3));
  root.innerHTML = `<div class="home-page page-enter"><div class="home-kicker"><span class="tiny-star">✦</span> 星序 / 代码空间 <span class="kicker-line"></span> LEARN · UNDERSTAND · CREATE</div>
    <div class="home-heading"><div><h1>代码，让想法发生<span>。</span></h1><p>从一门语言开始，看清程序如何运行。</p></div><a class="button quiet" href="#/trace/c/functions">${icon('code')}打开程序追踪${icon('arrow')}</a></div>
    <section class="continue-panel"><div class="continue-copy"><div class="eyebrow gold">${icon('book')}${progress.last ? '继续你的学习旅程' : '从这里开始'}</div><h2>${language === 'python' ? 'Python' : language === 'java' ? 'Java' : 'C'} <span>·</span> ${esc(lesson.title)}</h2><p>${esc(lesson.summary)}</p><div class="learning-progress">${chapters
      .slice(pathStart, pathStart + 3)
      .map(
        (c, i) =>
          `<a href="${directoryUrl(language, c.lessons[0])}" class="path-node ${i + pathStart === current ? 'current' : ''}"><span class="path-dot">${i + pathStart === current ? '<i></i>' : ''}</span><span>${c.title}</span></a>`
      )
      .join(
        ''
      )}</div><a class="button primary" href="${progress.last ? lessonUrl(language, lesson.id) : directoryUrl(language)}">${progress.last ? '继续上次学习' : '查看课程目录'}${icon('arrow')}</a>${progress.last ? `<a class="text-link" href="${directoryUrl(language, lesson.id)}">查看课程目录</a>` : ''}</div>
    <div class="hero-visual" aria-label="一次循环中的条件判断与变量变化"><div class="orbit orbit-one"></div><div class="orbit orbit-two"></div><span class="visual-caption">一次小小的变化，也有清晰的来路。</span><div class="floating-code"><span class="code-dot"></span> while (count &lt; 3)</div><div class="hero-flow"><div class="flow-value"><small>变量 · 执行前</small><b>count <em>2</em></b></div><span class="flow-connector">${icon('arrow')}</span><div class="flow-condition"><small>条件判断</small><b>2 &lt; 3</b><span>true</span></div><span class="flow-connector gold">${icon('arrow')}</span><div class="flow-value next-value"><small>增加一次之后</small><b>count <em>3</em></b></div></div><div class="hero-flow-bottom"><span class="pulse-dot"></span> 先预测，再观察；理解每一步为什么发生。</div></div></section>
    <section class="home-section"><div class="section-heading"><h2><span>01</span>选择一门语言</h2><p>完整的路径，逐步深入。</p></div><div class="language-cards">
    ${[
      {
        id: 'python',
        icon: 'python',
        tag: '轻盈起步',
        title: 'Python',
        description: '先写程序，再理解数据。',
        detail: '类与对象 · 生成器 · 数据与项目',
      },
      {
        id: 'c',
        icon: 'code',
        tag: '看见底层',
        title: 'C',
        description: '从类型与内存理解程序。',
        detail: '指针与内存 · 结构体 · 文件与项目',
      },
      {
        id: 'java',
        icon: 'coffee',
        tag: '方法与对象',
        title: 'Java',
        description: '从方法走向对象。',
        detail: '封装与多态 · 泛型集合 · 项目',
      },
    ]
      .map(
        (l) =>
          `<a class="language-card ${l.id}" href="${directoryUrl(l.id as CourseLanguage)}"><div class="card-graphic">${l.id === 'c' ? '<span class="c-letter">C<span>int n = 3;</span></span>' : icon(l.icon)}<i class="graphic-orbit"></i></div><div class="language-card-top"><span class="language-tag">${l.tag}</span>${icon('arrow')}</div><h3>${l.title}</h3><p>${l.description}</p><span class="card-detail">${getCourse(l.id as CourseLanguage).lessons.length} 课 · ${l.detail}</span></a>`
      )
      .join('')}
    </div></section>
    <section class="home-section tools-section"><div class="section-heading"><h2><span>02</span>把过程变成看得见的理解</h2><p>从学会书写，走向真正理解。</p></div><div class="tool-cards"><a class="tool-card trace-tool" href="#/trace/c/functions"><div><span class="eyebrow">YOUR CODE, IN MOTION</span><h3>程序追踪${icon('arrow')}</h3><p>运行自己的代码，让变量与调用关系逐步展开。</p><span class="tool-link">进入工作台 ${icon('chevron')}</span></div><div class="mini-trace-art" aria-hidden="true"><span>n <b>3</b></span><i></i><span>twice(3)</span><i></i><span>result <b>6</b></span></div></a><a class="tool-card algo-tool" href="#/algorithms"><div><span class="eyebrow">MAKE THE INVISIBLE VISIBLE</span><h3>算法空间${icon('arrow')}</h3><p>从 DFS、BFS 到动态规划与数据结构，让每一步都有依据。</p><span class="tool-link">探索算法 ${icon('chevron')}</span></div><div class="mini-bars" aria-hidden="true">${[5, 2, 8, 1, 6].map((n, i) => `<span style="--bar-h:${n * 7 + 15}px;--delay:${i * 90}ms">${n}</span>`).join('')}</div></a></div></section><footer class="home-footer"><span>${icon('star')} ASTRA · 让好奇心找到方向</span><span>语言学习 / 执行可视化 / 算法探索</span></footer></div>`;
  return () => {};
}

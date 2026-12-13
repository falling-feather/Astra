export const $ = <T extends HTMLElement = HTMLElement>(query: string, base: ParentNode = document) =>
  base.querySelector<T>(query)!;
export const $$ = (query: string, base: ParentNode = document) =>
  Array.from(base.querySelectorAll<HTMLElement>(query));
export const pad = (i: number) => String(i).padStart(2, '0');
export const esc = (v: unknown) =>
  String(v)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
export const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const strokes = {
  arrow: 'M3 12h18m-7-6 7 6-7 6',
  back: 'M21 12H3m7 6-7-6 7-6',
  chevron: 'm9 5 7 7-7 7',
  book: 'M12 6C9 4 6 4 2 4v15q6-1 10 1 4-2 10-1V4q-6 0-10 2v14',
  trace: 'M6 4l-5 8 5 8m12-16 5 8-5 8M14 3l-4 18',
  pause: 'M8 5v14m8-14v14',
  play: 'M6 4 20 12 6 20Z',
  previous: 'M5 5v14m14 0L8 12 19 5Z',
  next: 'M19 5v14M5 5l11 7-11 7Z',
  start: 'M3 6v6h6M3 12a9 9 0 1 1 3 7',
  end: 'M21 4v16M3 6l8 6-8 6Zm9 0 8 6-8 6Z',
  muted: 'M11 4 5 9H2v6h3l6 5zM16 10l5 5m0-5-5 5',
  sound: 'M11 4 5 9H2v6h3l6 5zM15 8q4 4 0 8m3-11q7 7 0 14',
  expand: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  shrink: 'M9 3v6H3m12-6v6h6m0 6h-6v6m-6 0v-6H3',
  list: 'M8 5h13M8 12h13M8 19h13M3 5h.7M3 12h.7M3 19h.7',
  search: 'M17 10.5a6.8 6.8 0 1 1-13.6 0 6.8 6.8 0 0 1 13.6 0ZM15 15l6 6',
  x: 'M5 5l14 14M5 19 19 5',
  tick: 'M4 12l5 5L21 6',
  edit: 'M3 21l5-1L21 7l-4-4L4 16zM14 6l4 4',
  dial: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 5v7l5 3',
  download: 'M12 2v13m-5-5 5 5 5-5M3 15v6h18v-6',
  upload: 'M12 16V3M7 8l5-5 5 5M3 15v6h18v-6',
  star: 'M12 0q1 11 12 12-11 1-12 12Q11 13 0 12 11 11 12 0Z',
  plus: 'M12 4v16M4 12h16',
  minus: 'M4 12h16',
  point:
    'M12 0v5m0 14v5M0 12h5m14 0h5M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
  rewind: 'M21 5 12 12 21 19ZM11 5 2 12 11 19Z',
  fast: 'M3 5l9 7-9 7Zm10 0 9 7-9 7Z',
  eye: 'M1 12Q12-4 23 12 12 28 1 12ZM16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z',
};
export function icon(name: keyof typeof strokes, size = 18) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${name === 'star' ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${strokes[name]}"/></svg>`;
}
export function tool(id: string, name: keyof typeof strokes, label: string) {
  return `<button type="button" class="icon-btn" id="${id}" title="${label}" aria-label="${label}">${icon(name, 19)}</button>`;
}
export const emblem = `<svg viewBox="-28 -28 56 56" class="emblem" aria-hidden="true" fill="none" stroke="currentColor">
<circle r="19" stroke-dasharray="37 4 14 5"/><ellipse rx="9" ry="26" transform="rotate(45)"/><path d="M0-27Q2-2 20 0Q2 2 0 27Q-2 2-20 0Q-2-2 0-27Z" fill="currentColor"/><path d="m-10-10 20 20" /><circle cx="13.3" cy="-13.3" r="2.3" fill="currentColor"/></svg>`;
export function label(el: HTMLElement, str: string) {
  el.title = str;
  el.setAttribute('aria-label', str);
}
export const isTyping = (e: KeyboardEvent) =>
  e.target instanceof HTMLElement &&
  (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.target.tagName));
export const focusLesson = '#/lesson/c/functions';
export const focusTrace = '#/trace/c/functions';
export const paths = [
  ['#/', '首页'],
  ['#/learn/c', '课程目录'],
  [focusTrace, '程序追踪'],
  ['#/algorithms/dfs', '算法空间'],
  ['#/assistant', '助教工作台'],
];
export function pauseHidden(pause: () => void) {
  const hide = () => {
    if (document.hidden) pause();
  };
  document.addEventListener('visibilitychange', hide);
  return () => document.removeEventListener('visibilitychange', hide);
}

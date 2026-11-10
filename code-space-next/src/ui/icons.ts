const paths: Record<string, string> = {
  star: '<path d="m12 2 3 6.7 7 .8-5.2 4.8 1.5 7-6.3-3.6-6.3 3.6 1.5-7L2 9.5l7-.8Z"/>',
  arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  back: '<path d="M20 12H4m6-6-6 6 6 6"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  terminal: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m7 8 4 4-4 4m7 0h3"/>',
  database: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0"/>',
  branch:
    '<path d="M6 3v12c0 4 12 4 12 0V8M6 8c0 5 12 5 12 0"/><circle cx="6" cy="3" r="2"/><circle cx="18" cy="6" r="2"/><circle cx="6" cy="21" r="2"/>',
  function: '<path d="M6 20 12 4h5M8 12h9M15 17l6 5m0-5-6 5"/>',
  array: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M9 6v12m7-12v12"/>',
  spark: '<path d="m12 2 2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4Z"/>',
  code: '<path d="m8 6-6 6 6 6m8-12 6 6-6 6m-3-15-2 18"/>',
  play: '<path d="m8 4 12 8-12 8Z"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  stop: '<rect x="6" y="6" width="12" height="12"/>',
  next: '<path d="m5 5 10 7-10 7ZM19 5v14"/>',
  previous: '<path d="m19 5-10 7 10 7ZM5 5v14"/>',
  reset: '<path d="M3 10a9 9 0 1 1 1 8M3 3v7h7"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  compare: '<path d="M3 7h18m-4-4 4 4-4 4M21 17H3m4-4-4 4 4 4"/>',
  check: '<path d="m5 12 4 4L20 5"/>',
  book: '<path d="M12 5C8 2 3 3 2 4v15c4-2 7-2 10 1 3-3 6-3 10-1V4c-4-2-7-2-10 1Zm0 0v15"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  layers: '<path d="m12 3 10 5-10 5L2 8Zm-10 9 10 5 10-5M2 16l10 5 10-5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v1"/>',
  expand: '<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>',
  search: '<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>',
  into: '<path d="M12 2v12m-5-5 5 5 5-5M5 21h14"/>',
  over: '<path d="M3 15V9c0-8 18-8 18 0v6m-4-4 4 4 3-4M8 21h8"/>',
  python:
    '<path d="M12 2C5 2 5 4 5 8h9v2H3c-3 0-3 10 0 10h4v-5h10V7c0-4-1-5-5-5ZM12 22c7 0 7-2 7-6h-9v-2h11c3 0 3-10 0-10h-4"/><path d="M9 5h.01M15 19h.01"/>',
  coffee:
    '<path d="M5 9h12v8c0 5-12 5-12 0ZM17 10h2c5 0 5 7-2 7M3 22h16M9 2c-4 2 4 3 0 5m5-6c-4 2 4 3 0 5"/>',
  keyboard:
    '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M5 9h1m3 0h1m3 0h1m3 0h1M5 13h1m3 0h1m3 0h1m3 0h1M7 16h10"/>',
};
export function icon(name: string, cls = '') {
  return `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.code}</svg>`;
}
export function esc(value: unknown) {
  return String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!
  );
}

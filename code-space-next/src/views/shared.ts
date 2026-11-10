import { esc } from '../ui/icons.ts';

export function breadcrumb(parts: string[]) {
  return `<div class="breadcrumb"><a href="#/">代码空间</a>${parts.map((p) => `<span>/</span><span>${esc(p)}</span>`).join('')}</div>`;
}

import { esc } from './icons.ts';

// 在原文上识别标识符，避免把 &、< 等符号的 HTML 转义序列拆成代码片段。
export function lessonText(body: string) {
  return body
    .trim()
    .split(/\n+/)
    .flatMap((line) => (line.length > 145 ? line.split(/(?<=。)(?=.{32})/u) : [line]))
    .map((line) => {
      const text = line
        .split(/(\b[A-Za-z_]\w*(?:\([A-Za-z_]\w*\)|\(\))?)/g)
        .map((part, i) => (i % 2 ? `<code>${esc(part)}</code>` : esc(part)))
        .join('');
      return `<p>${text}</p>`;
    })
    .join('');
}

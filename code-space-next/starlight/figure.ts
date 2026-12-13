import { icon } from './common.ts';
import { controls } from './program.ts';
export const diagram = () => `<div class="demo"><div class="dial-example">
 <div class="row mini">${icon('star', 13)} 试着改变 n 的值</div>
 <div class="counter"><button id="less" aria-label="减一">${icon('minus')}</button><strong id="number"></strong><button id="more" aria-label="加一">${icon('plus')}</button></div>
 <code>int result = twice(n);</code><span id="response" aria-live="polite"></span><label class="change"><input type="checkbox" id="plusOne" ${controls.increment ? 'checked' : ''}> 先给 value 加 1</label></div>
 <div id="flight"></div></div><p class="source-note" id="illustration-note" hidden>图解演示原课例。逐步运行时将使用你修改后的代码。</p>`;
export function flight() {
  const { n, increment } = controls;
  return `<div class="flight"><svg viewBox="0 0 540 230" role="img" aria-label="从 main 传入参数，twice 计算后再返回 main">
 <defs><path id="in" d="M75 110 Q260 -31 465 110"/><path id="out" d="M465 116 Q260 276 75 116"/></defs>
 <g fill="none" stroke-width="1.1"><use href="#in" stroke="#83dcf8"/><use href="#out" stroke="#eabe76"/>
 <ellipse cx="270" cy="115" rx="244" ry="100" stroke="#a3cbe35a" stroke-dasharray="2 6"/>
 <path d="m270 35 10 5-10 5" stroke="#8de2f7"/><path d="m270 191-10 5 10 5" stroke="#f8ce87"/></g>
 ${[75, 465].map((x, i) => `<g transform="translate(${x} 113)"><circle r="48" fill="#07182d" stroke="${i ? '#eabe76' : '#79c2e7'}"/><circle r="54" stroke="#96d5fa86" fill="none" stroke-dasharray="1 4"/><text y="6" class="fn">${i ? 'twice' : 'main'}</text></g>`).join('')}
 <text x="270" y="26" class="cold">传入 ${n}</text><text class="product" x="270" y="127">${increment ? `(${n} + 1)` : n} × 2</text><text x="270" y="222" class="warm">返回 ${(n + Number(increment)) * 2}</text>
 <g class="traveler"><circle r="4" fill="#a1eaff"><animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="0;.06;.09;.39;.42;1" dur="4s" repeatCount="indefinite"/><animateMotion dur="4s" keyTimes="0;0.46;1" keyPoints="0;1;1" calcMode="linear" repeatCount="indefinite"><mpath href="#in"/></animateMotion></circle>
 <circle r="4" fill="#ffe1a4"><animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="0;.55;.59;.91;.94;1" dur="4s" repeatCount="indefinite"/><animateMotion dur="4s" keyTimes="0;0.5;1" keyPoints="0;0;1" calcMode="linear" repeatCount="indefinite"><mpath href="#out"/></animateMotion></circle></g></svg></div>`;
}

import { $, icon, tool, label, pad, pauseHidden, isTyping } from './common.ts';
export function replay(
  element: HTMLElement,
  render: (index: number, scrub: boolean, interval: number) => boolean | void
) {
  element.innerHTML = `<div class="transport">
  <div class="switches">${tool('reset', 'start', '回到开始')}${tool('previous', 'previous', '上一步')}
  ${tool('play', 'play', '播放')}${tool('next', 'next', '下一步')}${tool('end', 'end', '查看结果')}</div>
  <div class="scale"><input type="range" id="seek" min="0" value="0" max="0" aria-label="时间轴"></div>
  <span class="count"></span><select aria-label="播放速度" id="speed"><option value="2">0.5×</option><option value="1" selected>1×</option><option value=".5">2×</option><option value=".25">4×</option></select></div>`;
  const seek = $<HTMLInputElement>('#seek', element),
    play = $('#play', element),
    speed = $<HTMLSelectElement>('#speed', element);
  let n = 1,
    i = 0,
    timer = 0;
  function pause() {
    clearTimeout(timer);
    timer = 0;
    play.innerHTML = icon('play', 20);
    label(play, i === n - 1 ? '重播' : '播放');
  }
  function jump(to: number, playing = false, scrub = false) {
    i = Math.max(0, Math.min(to, n - 1));
    element.classList.toggle('stepping', !scrub);
    seek.value = String(i);
    seek.setAttribute('aria-valuetext', `第 ${i + 1} 步，共 ${n} 步`);
    element.style.setProperty('--progress', `${(100 * i) / Math.max(1, n - 1)}%`);
    $('.count', element).textContent = `${pad(i + 1)} / ${pad(n)}`;
    for (const id of ['previous', 'reset', 'end', 'next'])
      $<HTMLButtonElement>('#' + id, element).disabled =
        id === 'next' || id === 'end' ? i === n - 1 : i === 0;
    const interval = 1300 * Number(speed.value);
    const halt = render(i, scrub, interval);
    if (halt || !playing || i === n - 1) pause();
    else {
      play.innerHTML = icon('pause', 20);
      label(play, '暂停');
      timer = window.setTimeout(() => jump(i + 1, true), interval);
    }
  }
  play.onclick = () => {
    if (timer) pause();
    else jump(i === n - 1 ? 0 : i + 1, true);
  };
  seek.oninput = () => jump(+seek.value, false, true);
  $('#previous', element).onclick = () => jump(i - 1);
  $('#next', element).onclick = () => jump(i + 1);
  $('#reset', element).onclick = () => jump(0);
  $('#end', element).onclick = () => jump(n - 1);
  function keys(e: KeyboardEvent) {
    if (isTyping(e) || e.ctrlKey || e.altKey || e.metaKey || element.hidden) return;
    if (e.key === ' ') {
      e.preventDefault();
      play.click();
    }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      jump(i + (e.key === 'ArrowRight' ? 1 : -1));
    }
  }
  const unbind = pauseHidden(pause);
  addEventListener('keydown', keys);
  return {
    load(length: number, start = 0) {
      n = length;
      seek.max = String(n - 1);
      jump(start, false, true);
    },
    jump,
    pause,
    get index() {
      return i;
    },
    destroy() {
      pause();
      unbind();
      removeEventListener('keydown', keys);
    },
  };
}

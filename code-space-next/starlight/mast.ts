import { $, $$, esc, paths, icon, label, emblem, tool } from './common.ts';
export function mountMast(homeURL = '#/', astra?: string) {
  $('#app').innerHTML = `<header class="mast">
<a class="brand" href="${esc(homeURL)}" aria-label="星序 · 代码空间首页">${emblem}<small>ASTRA</small><b></b>代码空间</a>
<nav class="menu" id="menu" aria-label="代码空间">${paths.map(([href, name], i) => `<a href="${i === 3 && astra ? '#/algorithms' : href}" ${href === paths[2][0] ? 'data-trace' : ''}>${name}</a>`).join('')}</nav>
<div class="tools">${astra ? `<a class="return-astra" href="${esc(astra)}" aria-label="返回星序" title="返回星序">${icon('back', 17)}<span>星序</span></a>` : ''}${tool('sound', 'muted', '开启星空和弦')}<i></i>${tool('full', 'expand', '进入全屏')}${tool('burger', 'list', '打开菜单')}</div></header><main id="main-content" tabindex="-1"></main>`;

  const menu = (open: boolean) => {
    $('#menu').classList.toggle('open', open);
    $('#burger').setAttribute('aria-expanded', String(open));
    label($('#burger'), open ? '收起菜单' : '打开菜单');
    $('#burger').innerHTML = icon(open ? 'x' : 'list');
  };
  $('#burger').setAttribute('aria-controls', 'menu');
  menu(false);
  document.addEventListener('click', (e) => {
    const target = e.target as Element;
    if (target.closest('#burger')) menu(!$('#menu').classList.contains('open'));
    else if ($('#menu').classList.contains('open')) menu(false);
    if (target.closest('a')?.hash === location.hash) window.scrollTo(0, 0);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') menu(false);
  });
  $('#full').hidden = !document.fullscreenEnabled;
  $('#full').onclick = async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  };
  document.addEventListener('fullscreenchange', () => {
    const full = !!document.fullscreenElement;
    $('#full').innerHTML = icon(full ? 'shrink' : 'expand');
    label($('#full'), full ? '退出全屏' : '进入全屏');
  });
  let music: AudioContext | undefined,
    interval = 0;
  $('#sound').onclick = async () => {
    const enabled = !music;
    if (music) {
      clearInterval(interval);
      await music.close();
      music = undefined;
    } else {
      const audio = (music = new AudioContext());
      await audio.resume();
      let i = 0;
      const notes = [196, 293.66, 392, 493.88, 369.99, 220, 329.63, 440, 587.33, 293.66, 246.94, 392];
      function tone() {
        const t = audio.currentTime;
        const key = notes[i++ % notes.length];
        for (const [f, vol] of [
          [key, 0.065],
          [key * 2.002, 0.018],
          [key / 2, 0.045],
        ]) {
          const osc = audio.createOscillator(),
            g = audio.createGain();
          osc.frequency.value = f;
          osc.connect(g);
          g.connect(audio.destination);
          g.gain.setValueAtTime(0, t);
          g.gain.linearRampToValueAtTime(vol, t + 0.48);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 5.2);
          osc.start(t);
          osc.stop(t + 5.3);
        }
      }
      tone();
      interval = window.setInterval(tone, 1650);
    }
    $('#sound').innerHTML = icon(enabled ? 'sound' : 'muted');
    label($('#sound'), enabled ? '关闭星空和弦' : '开启星空和弦');
    $('#sound').setAttribute('aria-pressed', String(enabled));
  };
  document.addEventListener('visibilitychange', () => {
    if (music) void (document.hidden ? music.suspend() : music.resume());
  });
  return {
    menu,
    root: $('#main-content'),
    select(tab: number) {
      menu(false);
      $$('.menu a').forEach((el, i) => {
        if (i === tab) el.setAttribute('aria-current', 'page');
        else el.removeAttribute('aria-current');
      });
    },
  };
}

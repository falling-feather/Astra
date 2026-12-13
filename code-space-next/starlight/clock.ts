import { $, $$, icon, tool, pad, label, reduced } from './common.ts';
import { clockDelta } from './model.ts';
import type { Sky } from './sky.ts';
import {
  projector,
  dialPoint,
  dialLayout,
  letterRadius,
  rimRadius,
  stops,
  arcTo,
  type DialLayout,
  type Projection,
} from './navigation.ts';
import { instrument } from './instrument.ts';
import dome from './dome.png';

export function home(root: HTMLElement, sky: Sky) {
  root.innerHTML = `<div class="landing">
 <img class="observatory" alt="" src="${dome}" draggable="false">
 <div class="astrolabe">
  <canvas class="chronometer" aria-hidden="true"></canvas>
  <div id="dial" tabindex="0" role="slider" aria-label="星盘目录，左右键选择，回车进入" aria-valuemin="1" aria-valuemax="${stops.length}"></div>
  <nav class="stations" aria-label="星盘目录">
  ${stops.map((s, i) => `<a href="${s.href}" draggable="false" data-stop="${i}" class="station">${s.label}</a>`).join('')}
  </nav>
 </div>
 <div class="intro">
    <div class="overline">${icon('star', 13)} CODE SPACE</div>
    <h1>代码空间</h1>
    <div class="title-rule"><span></span>${icon('star', 12)}<span></span></div>
    <p>在星轨之间，读懂程序的每一刻。</p>
    <div class="cta"><a href="#/lesson/c/functions" class="gold">开始学习 ${icon('arrow', 22)}</a><a class="line-link" href="#/learn/c">${icon('book', 19)} 浏览课程</a></div>
   </div>
   <div class="timebar">
    <div class="readout"><span class="mini" id="clockDate"></span><time id="localTime"></time></div>
    <div class="t-control">${tool('rew', 'rewind', '倒流时间')}${tool('freeze', 'pause', '暂停时间')}${tool('fwd', 'fast', '加速时间')}
    <output id="tempo"></output></div>
    <div class="time-ticks"></div>
    <span class="instructions">${icon('dial')} <span id="destination" role="status"></span></span>
    <button id="now" class="plain">${icon('start', 16)} 此刻</button>
   </div>
 </div>`;
  const landing = $('.landing'),
    dial = $('.astrolabe'),
    handle = $('#dial'),
    links = $$('[data-stop]'),
    guide = $('#destination');
  const face = instrument($<HTMLCanvasElement>('.chronometer'));
  const timeNode = $('#localTime'),
    date = $('#clockDate');
  const epoch = Date.now();
  let time = epoch,
    speed = reduced.matches ? 0 : 1,
    live = !!speed,
    last = performance.now(),
    seconds = -1,
    req = 0;
  let layout: DialLayout, camera: Projection;
  let pitch: number, roll: number, targetPitch: number, targetRoll: number;
  let index: number | null = 1,
    aim: number,
    pointer: number;
  let drag:
    | {
        id: number;
        angle: number;
        prior: number;
        time: number;
        live: boolean;
        hasMoved: boolean;
        startX: number;
        startY: number;
      }
    | undefined;
  let moving = false,
    arrival = 0,
    disposed = false;
  let skyPhase = 0;
  sky.mode(true);
  function place() {
    camera = projector(pitch, roll);
    const { cx, cy, unit, angles } = layout;
    handle.style.transform = `translate(-50%, -50%) rotate(${roll}rad) scaleY(${camera.cp})`;
    links.forEach((el, i) => {
      const angle = angles[i];
      const [x, y] = camera.project(letterRadius * Math.cos(angle), letterRadius * Math.sin(angle), 0);
      el.style.left = `${cx + unit * x}px`;
      el.style.top = `${cy + unit * y}px`;
    });
  }
  function fit() {
    const rect = dial.getBoundingClientRect();
    layout = dialLayout(rect.width, rect.height);
    const { compact, cx, cy, unit, angles } = layout;
    landing.classList.toggle('compact', compact);
    handle.style.width = `${unit * rimRadius * 2}px`;
    handle.style.left = `${cx}px`;
    handle.style.top = `${cy}px`;
    sky.axis(rect.x + cx, rect.top + scrollY + cy, unit * rimRadius);
    targetPitch = pitch = layout.pitch;
    targetRoll = roll = layout.roll;
    pointer = aim = angles[index ?? 1];
    face.resize(unit);
    place();
  }
  function select(next: number | null) {
    index = next;
    if (index !== null) {
      aim = layout.angles[index];
      handle.setAttribute('aria-valuenow', String(index + 1));
      handle.setAttribute('aria-valuetext', stops[index].label);
    }
    links.forEach((el, k) => el.classList.toggle('lit', index === k));
    guide.textContent =
      next === null
        ? '移向目录继续选择，松手取消'
        : moving
          ? `正在进入 · ${stops[next].label}`
          : drag
            ? `松手进入 ${stops[next].label}　·　回中心取消`
            : '拖动指针选目录，松手进入';
    dial.classList.toggle('aiming', !!drag || moving);
  }
  function draw(now: number) {
    const delta = Math.max(0, now - last);
    last = now;
    if (!drag) {
      if (live) time = Date.now();
      else time += delta * speed;
    }
    const dateTime = new Date(time),
      v = dateTime.getHours() * 3600 + dateTime.getMinutes() * 60 + dateTime.getSeconds();
    if (v !== seconds) {
      timeNode.textContent = `${pad(dateTime.getHours())}:${pad(dateTime.getMinutes())}:${pad(dateTime.getSeconds())}`;
      date.textContent = `${dateTime.getFullYear()} . ${pad(dateTime.getMonth() + 1)} . ${pad(dateTime.getDate())}   /   ${live ? '本地时间' : '模拟时间'}`;
      seconds = v;
    }
    const step = reduced.matches ? 1 : 1 - Math.exp(-delta / (moving ? 56 : 90));
    if (!drag && Math.abs(targetPitch - pitch) + Math.abs(targetRoll - roll) > 0.0001) {
      pitch += (targetPitch - pitch) * step;
      roll += (targetRoll - roll) * step;
      place();
    }
    pointer += arcTo(pointer, aim) * (drag || reduced.matches ? 1 : step);
    const elapsed = drag
      ? 0
      : (Math.min(delta, 100) * Math.sign(speed) * Math.min(Math.abs(speed), 3)) / 1000;
    skyPhase += elapsed;
    const offset = ((time - epoch) * Math.PI) / 21600000;
    face.render(
      camera,
      layout,
      v + dateTime.getMilliseconds() / 1000,
      pointer,
      index,
      !!drag || moving,
      skyPhase + offset * 5
    );
    sky.tick(elapsed, offset);
  }
  function loop(now: number) {
    req = 0;
    if (disposed || document.hidden) return;
    if (now - last > 25 || !speed || drag) draw(now);
    if (
      (speed && !drag) ||
      Math.abs(arcTo(pointer, aim)) > 0.002 ||
      (!drag && Math.abs(pitch - targetPitch) + Math.abs(roll - targetRoll) > 0.0001)
    )
      schedule();
  }
  function schedule() {
    if (!req && !disposed) req = requestAnimationFrame(loop);
  }
  function rate(next: number, realtime = false) {
    speed = next;
    live = realtime;
    last = performance.now();
    seconds = -1;
    $('#freeze').innerHTML = icon(speed ? 'pause' : 'play', 21);
    label($('#freeze'), speed ? '暂停时间' : '继续时间');
    $('#tempo').textContent = speed ? `${speed < 0 ? '−' : ''}${Math.abs(speed)}×` : '暂停';
    $('#rew').classList.toggle('lit', speed < 0);
    $('#fwd').classList.toggle('lit', speed > 1);
    draw(last);
    schedule();
  }
  $('#rew').onclick = () => rate(speed === -10 ? -30 : speed === -30 ? -60 : -10);
  $('#fwd').onclick = () => rate(speed === 10 ? 30 : speed === 30 ? 60 : 10);
  $('#freeze').onclick = () => rate(speed ? 0 : 1);
  $('#now').onclick = () => {
    time = Date.now();
    rate(1, true);
  };
  function hit(e: PointerEvent) {
    const rect = dial.getBoundingClientRect();
    const { cx, cy, unit, angles } = layout;
    return dialPoint(camera, (e.clientX - rect.left - cx) / unit, (e.clientY - rect.top - cy) / unit, angles);
  }
  function follow(e: PointerEvent) {
    if (moving || drag || e.pointerType === 'touch' || reduced.matches || !speed) return;
    const tilt = layout.compact ? 0.08 : Math.min(0.083, layout.roll * 0.14);
    targetPitch = layout.pitch + (e.clientY / innerHeight - 0.5) * tilt;
    targetRoll = layout.roll + (e.clientX / innerWidth - 0.5) * tilt;
    schedule();
  }
  function enter(i: number) {
    if (moving) return;
    moving = true;
    select(i);
    schedule();
    if (reduced.matches) {
      location.hash = stops[i].href;
      return;
    }
    arrival = window.setTimeout(() => {
      if (!disposed) location.hash = stops[i].href;
    }, 360);
  }
  function cancel() {
    clearTimeout(arrival);
    moving = false;
    if (drag) {
      const saved = drag;
      drag = undefined;
      if (dial.hasPointerCapture(saved.id)) dial.releasePointerCapture(saved.id);
      time = saved.time;
      live = saved.live;
      seconds = -1;
      select(saved.prior);
    } else select(index ?? 1);
    schedule();
  }
  dial.onpointerdown = (e) => {
    if (moving || drag || !e.isPrimary || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
      return;
    const link = (e.target as HTMLElement).closest<HTMLElement>('[data-stop]');
    const point = hit(e);
    drag = {
      id: e.pointerId,
      angle: point.angle,
      prior: index ?? 1,
      time,
      live,
      hasMoved: false,
      startX: e.clientX,
      startY: e.clientY,
    };
    if (!link) handle.focus({ preventScroll: true });
    dial.setPointerCapture(e.pointerId);
    select(link ? Number(link.dataset.stop) : point.index);
    if (!link && point.index !== null) aim = point.angle;
    schedule();
  };
  dial.onpointermove = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.hasMoved && Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < 4) return;
    drag.hasMoved = true;
    const hitPoint = hit(e);
    if (hitPoint.index !== null) {
      time += clockDelta(drag.angle, hitPoint.angle);
      live = false;
      seconds = -1;
    }
    drag.angle = hitPoint.angle;
    if (hitPoint.index !== index) select(hitPoint.index);
    if (index !== null) aim = hitPoint.angle;
    schedule();
  };
  dial.onpointerup = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (index === null) {
      cancel();
      return;
    }
    drag = undefined;
    enter(index);
  };
  dial.onlostpointercapture = () => {
    if (drag) cancel();
  };
  dial.onpointercancel = cancel;
  links.forEach((anchor, i) => {
    const activate = () => {
      if (!drag && !moving) {
        select(i);
        schedule();
      }
    };
    anchor.onpointerenter = activate;
    anchor.onfocus = activate;
    anchor.onclick = (e) => {
      if (e.ctrlKey || e.shiftKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      enter(i);
    };
  });
  handle.onkeydown = (e) => {
    if (drag || moving) return;
    const key = e.key;
    if (key === 'Enter' || key === ' ') {
      e.preventDefault();
      enter(index ?? 1);
      return;
    }
    if (!['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(key)) return;
    e.preventDefault();
    const d = key === 'ArrowRight' || key === 'ArrowUp' ? 1 : -1;
    select(
      key === 'Home' ? 0 : key === 'End' ? stops.length - 1 : ((index ?? 1) + d + stops.length) % stops.length
    );
    schedule();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && (drag || moving)) cancel();
  };
  const visibility = () => {
    if (document.hidden) {
      if (drag || moving) cancel();
      cancelAnimationFrame(req);
      req = 0;
    } else {
      last = performance.now();
      schedule();
    }
  };
  const motion = () => {
    if (reduced.matches) {
      targetPitch = layout.pitch;
      targetRoll = layout.roll;
      rate(0);
    }
  };
  const reflow = new ResizeObserver(() => {
    fit();
    draw(performance.now());
  });
  reflow.observe(dial);
  document.addEventListener('visibilitychange', visibility);
  reduced.addEventListener('change', motion);
  window.addEventListener('pointermove', follow);
  window.addEventListener('keydown', onKey);
  fit();
  select(index);
  rate(speed, live);
  return () => {
    disposed = true;
    clearTimeout(arrival);
    cancelAnimationFrame(req);
    reflow.disconnect();
    document.removeEventListener('visibilitychange', visibility);
    reduced.removeEventListener('change', motion);
    window.removeEventListener('pointermove', follow);
    window.removeEventListener('keydown', onKey);
  };
}

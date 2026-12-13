import type { TraceFrame } from '../src/types.ts';
import { $, $$, reduced } from './common.ts';
import { transition } from './transition.ts';

type Box = { node: HTMLElement; rect: DOMRect };
const ease = 'cubic-bezier(.2,.75,.2,1)';
export function traceMotion(root: ParentNode = document) {
  const boxes = (query: string, key: string) =>
    new Map(
      $$(query, root).map((node) => [node.dataset[key]!, { node, rect: node.getBoundingClientRect() }])
    );
  const editor = () => $('.editor,.code-editor-host', root);
  const animations = new Set<Animation>(),
    extras = new Set<HTMLElement>();
  let line: HTMLElement | undefined,
    raf = 0;
  let last: { frame: TraceFrame; index: number } | undefined;
  function stop() {
    cancelAnimationFrame(raf);
    animations.forEach((a) => a.cancel());
    animations.clear();
    extras.forEach((n) => n.remove());
    extras.clear();
    line?.classList.remove('in-flight');
    line = undefined;
  }
  function clear() {
    last = undefined;
    stop();
  }
  function move(node: HTMLElement, keys: Keyframe[], duration: number, delay = 0, after?: () => void) {
    const animation = node.animate(keys, { duration, delay, easing: ease, fill: 'backwards' });
    animations.add(animation);
    // 新一步替换进行中的动画时，Web Animations 会以 AbortError 结束旧承诺。
    void animation.finished.catch((error: unknown) => {
      if (!(error instanceof Error && error.name === 'AbortError')) throw error;
    });
    animation.onfinish = () => {
      if (animations.delete(animation)) after?.();
    };
  }
  function transient(el: HTMLElement, host: HTMLElement) {
    el.inert = true;
    el.setAttribute('aria-hidden', 'true');
    extras.add(el);
    host.append(el);
    return () => {
      extras.delete(el);
      el.remove();
    };
  }
  // Reposition existing visual objects by identity, not by their current array index.
  function slide(
    boxesBefore: Map<string, Box>,
    boxesAfter: Map<string, Box>,
    duration: number,
    dir: number,
    kind: string
  ) {
    for (const [key, { node, rect }] of boxesAfter) {
      const old = boxesBefore.get(key);
      const dx = old ? old.rect.x - rect.x : dir * (kind === 'call' ? 66 : 24);
      const dy = old ? old.rect.y - rect.y : 5;
      if (old && Math.abs(dx) + Math.abs(dy) < 1) continue;
      move(
        node,
        [
          { opacity: old ? 1 : 0, transform: `translate(${dx}px,${dy}px) scale(${old ? 1 : 0.94})` },
          { opacity: 1, transform: 'none' },
        ],
        duration,
        old ? 0 : duration * 0.1
      );
    }
  }
  function highlight(before: DOMRect | undefined, duration: number) {
    if (!before) return;
    raf = requestAnimationFrame(() => {
      const host = editor();
      line = host.querySelector<HTMLElement>('.execution-line') ?? undefined;
      if (!line) return;
      const r = host.getBoundingClientRect(),
        to = line.getBoundingClientRect();
      if (Math.abs(before.top - to.top) < 1) return;
      const bar = document.createElement('span');
      bar.className = 'trace-ribbon';
      Object.assign(bar.style, {
        left: `${to.left - r.left}px`,
        top: `${to.top - r.top}px`,
        width: `${to.width}px`,
        height: `${to.height}px`,
      });
      line.classList.add('in-flight');
      const remove = transient(bar, host);
      move(
        bar,
        [{ transform: `translateY(${before.top - to.top}px)` }, { transform: 'none' }],
        duration * 0.77,
        0,
        () => {
          remove();
          line?.classList.remove('in-flight');
        }
      );
    });
  }
  function begin(current: TraceFrame, index: number, scrub: boolean, interval: number) {
    stop();
    const old = last;
    last = { frame: current, index };
    if (!old || reduced.matches || document.hidden || typeof HTMLElement.prototype.animate !== 'function')
      return;
    const motion = transition(old.frame, current, index - old.index, scrub);
    if (motion.kind === 'still') return;
    const dir = motion.reverse ? -1 : 1;
    const duration = Math.min(motion.kind === 'jump' ? 300 : 515, interval * 0.8);
    const prior = boxes('[data-frame]', 'frame'),
      priorSteps = boxes('[data-jump]', 'jump');
    const before = editor()?.querySelector('.execution-line')?.getBoundingClientRect();
    return () => {
      const next = boxes('[data-frame]', 'frame');
      const host = $('#flow,.runtime-canvas', root),
        rect = host.getBoundingClientRect();
      slide(prior, next, duration, dir, motion.kind);
      slide(priorSteps, boxes('[data-jump]', 'jump'), duration * 0.79, dir, 'step');
      highlight(before, duration);
      for (const [key, exit] of prior) {
        if (next.has(key) || motion.kind === 'jump') continue;
        const node = exit.node;
        node.classList.add('departing');
        Object.assign(node.style, {
          left: `${exit.rect.x - rect.x + host.scrollLeft}px`,
          top: `${exit.rect.y - rect.y + host.scrollTop}px`,
          width: `${exit.rect.width}px`,
        });
        const remove = transient(node, host);
        move(
          node,
          [
            { opacity: 0.9, transform: 'none' },
            { opacity: 0, transform: `translate(${dir * 24}px,-12px) scale(.75)` },
          ],
          duration * 0.6,
          0,
          remove
        );
      }
      for (const [key, { node }] of next) {
        const priorScope = prior.get(key)?.node;
        for (const row of $$('.variable', node)) {
          const oldRow =
            priorScope && $$('.variable', priorScope).find((b) => b.dataset.ident === row.dataset.ident);
          const val = $('.current-value', row);
          if (oldRow && $('.current-value', oldRow).textContent === val.textContent) continue;
          move(
            val,
            [
              { opacity: 0, transform: `translateY(${dir * 14}px)` },
              { opacity: 1, color: '#ffdf90', transform: 'translateY(0)' },
              { color: getComputedStyle(val).color },
            ],
            duration * 0.7,
            duration * 0.22
          );
          move(
            row,
            [{ backgroundColor: '#d5a45c46' }, { backgroundColor: getComputedStyle(row).backgroundColor }],
            duration,
            duration * 0.1
          );
        }
      }
      // A value travels only when a real return frame is followed by the caller.
      if (motion.kind === 'return') {
        const returning = motion.reverse ? current : old.frame;
        const child = returning.scopes.at(-1),
          parent = returning.scopes.at(-2);
        const from = child && prior.get(child.id)?.rect,
          to = parent && next.get(parent.id)?.rect;
        const childRect = motion.reverse && child ? next.get(child.id)?.rect : from;
        const parentRect = motion.reverse && parent ? prior.get(parent.id)?.rect : to;
        if (childRect && parentRect && returning.returnValue !== undefined) {
          const chip = document.createElement('span');
          chip.className = 'travel-value';
          chip.textContent = String(returning.returnValue).slice(0, 18);
          const remove = transient(chip, host);
          const path = [childRect, parentRect];
          if (motion.reverse) path.reverse();
          const [a, b] = path.map((r) => [
            r.x + r.width * 0.5 - rect.x + host.scrollLeft,
            r.y + r.height * 0.55 - rect.y + host.scrollTop,
          ]);
          const at = (x: number, y: number) => `translate(${x}px,${y}px) translate(-50%,-50%)`;
          move(
            chip,
            [
              { transform: at(a[0], a[1]), opacity: 0 },
              { transform: at(a[0], a[1] - 13), opacity: 1, offset: 0.16 },
              {
                transform: at((a[0] + b[0]) / 2, Math.max(18, (a[1] + b[1]) / 2 - 28)),
                opacity: 1,
                offset: 0.6,
              },
              { transform: at(b[0], b[1]), opacity: 0 },
            ],
            duration * 1.12,
            0,
            remove
          );
        }
      }
      for (const el of $$(
        '#narrative h2,#narrative p,.path:not(.departing),.step-narrative,.call-connection',
        root
      )) {
        move(
          el,
          [
            { opacity: 0.15, transform: `translateY(${dir * 9}px)` },
            { opacity: 1, transform: 'none' },
          ],
          duration * 0.65
        );
      }
      const output = $('#out,.inspector-content .stdout', root);
      if (output && old.frame.stdout !== current.stdout)
        move(
          output,
          [{ color: '#ffda95', transform: `translateX(${dir * 19}px)` }, { transform: 'none' }],
          duration
        );
    };
  }
  return { begin, clear };
}

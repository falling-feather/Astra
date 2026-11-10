import { esc, icon } from './icons.ts';

export function directoryControls(href: string, label: string, shortcut: string) {
  return `<div class="directory-controls"><a class="button quiet small" href="${esc(href)}">${icon('back')}${esc(label)}</a>${directoryToggle(shortcut)}</div>`;
}

export function directoryToggle(label: string) {
  return `<button type="button" class="button quiet small" data-directory-open aria-haspopup="dialog" aria-expanded="false" aria-controls="quick-directory">${icon('layers')}${esc(label)}</button>`;
}

export function mountDirectoryDrawer(
  root: HTMLElement,
  title: string,
  mount: (panel: HTMLElement) => () => void
) {
  const trigger = root.querySelector<HTMLButtonElement>('[data-directory-open]')!;
  const drawer = document.createElement('dialog');
  drawer.id = 'quick-directory';
  drawer.className = 'directory-drawer';
  drawer.setAttribute('aria-labelledby', 'quick-directory-title');
  drawer.innerHTML = `<div class="directory-drawer-sheet"><header class="directory-drawer-heading"><h2 id="quick-directory-title" tabindex="-1">${esc(title)}</h2><button type="button" class="button quiet small icon-button" data-directory-close aria-label="关闭目录">${icon('close')}</button></header><div class="directory-drawer-body"></div></div>`;
  root.append(drawer);

  let disposePanel: (() => void) | undefined;
  const open = () => {
    if (drawer.open) return;
    if (!disposePanel) disposePanel = mount(drawer.querySelector<HTMLElement>('.directory-drawer-body')!);
    drawer.showModal();
    trigger.setAttribute('aria-expanded', 'true');
    drawer.querySelector<HTMLElement>('h2')!.focus({ preventScroll: true });
  };
  const onClose = () => trigger.setAttribute('aria-expanded', 'false');
  const onClick = (event: MouseEvent) => {
    const target = event.target as Element;
    const directLink =
      target.closest('a[href^="#/"]') && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey;
    if (target === drawer || target.closest('[data-directory-close]') || directLink) drawer.close();
  };
  trigger.addEventListener('click', open);
  drawer.addEventListener('click', onClick);
  drawer.addEventListener('close', onClose);
  return () => {
    trigger.removeEventListener('click', open);
    drawer.removeEventListener('click', onClick);
    drawer.removeEventListener('close', onClose);
    if (drawer.open) drawer.close();
    disposePanel?.();
    drawer.remove();
  };
}

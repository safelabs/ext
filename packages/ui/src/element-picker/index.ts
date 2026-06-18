import { getAdjacentSelectableElement, getElementAtPoint } from '@safelabs/core';

export interface ElementPickerOptions {
  onSelect: (element: Element) => void;
  onCancel: () => void;
  ignoreRoots?: HTMLElement[];
}

export interface ElementPickerController {
  destroy: () => void;
}

export function startElementPicker(options: ElementPickerOptions): ElementPickerController {
  const ignoreRoots = options.ignoreRoots ?? [];
  let current: Element | null = null;
  let destroyed = false;

  const host = document.createElement('div');
  host.setAttribute('data-safelabs-ui', 'element-picker');
  const shadow = host.attachShadow({ mode: 'open' });

  const style = document.createElement('style');
  style.textContent = `
    :host { all: initial; }
    .highlight {
      position: fixed; pointer-events: none; outline: 2px solid #2563eb;
      outline-offset: 1px; background: rgba(37,99,235,0.12); z-index: 2147483644;
      transition: top 0.05s, left 0.05s, width 0.05s, height 0.05s;
    }
    .banner {
      position: fixed; top: 12px; left: 50%; transform: translateX(-50%);
      z-index: 2147483645; background: #fff; color: #18181b;
      border: 1px solid #e4e4e7; border-radius: 999px; padding: 8px 16px;
      box-shadow: 0 10px 40px rgba(0,0,0,0.15); font: 13px system-ui, sans-serif;
      pointer-events: none;
    }
    @media (prefers-color-scheme: dark) {
      .banner { background: #18181b; color: #fafafa; border-color: #3f3f46; }
    }
  `;
  shadow.appendChild(style);

  const highlight = document.createElement('div');
  highlight.className = 'highlight';
  const banner = document.createElement('div');
  banner.className = 'banner';
  banner.textContent = 'Click to select · Arrow keys to navigate · Enter to confirm · Esc to cancel';
  shadow.appendChild(highlight);
  shadow.appendChild(banner);

  const overlay = document.createElement('div');
  overlay.setAttribute('data-safelabs-ui', 'picker-overlay');
  Object.assign(overlay.style, {
    position: 'fixed',
    inset: '0',
    zIndex: '2147483643',
    cursor: 'crosshair',
    background: 'transparent',
  });

  document.documentElement.appendChild(host);
  document.documentElement.appendChild(overlay);

  function updateHighlight(el: Element) {
    const rect = el.getBoundingClientRect();
    Object.assign(highlight.style, {
      top: `${rect.top}px`,
      left: `${rect.left}px`,
      width: `${rect.width}px`,
      height: `${rect.height}px`,
      display: rect.width > 0 && rect.height > 0 ? 'block' : 'none',
    });
  }

  function setCurrent(el: Element | null) {
    if (!el || destroyed) return;
    current = el;
    updateHighlight(el);
  }

  function onMouseMove(e: MouseEvent) {
    const el = getElementAtPoint(e.clientX, e.clientY, ignoreRoots);
    if (el) setCurrent(el);
  }

  function onClick(e: MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    if (current) {
      cleanup();
      options.onSelect(current);
    }
  }

  function onKeyDown(e: KeyboardEvent) {
    if (destroyed) return;

    if (e.key === 'Escape') {
      e.preventDefault();
      cleanup();
      options.onCancel();
      return;
    }

    if (!current) return;

    if (e.key === 'Enter') {
      e.preventDefault();
      cleanup();
      options.onSelect(current);
      return;
    }

    const dirMap: Record<string, 'up' | 'down' | 'left' | 'right'> = {
      ArrowUp: 'up',
      ArrowDown: 'down',
      ArrowLeft: 'left',
      ArrowRight: 'right',
    };
    const dir = dirMap[e.key];
    if (dir) {
      e.preventDefault();
      const next = getAdjacentSelectableElement(current, dir);
      if (next) setCurrent(next);
    }
  }

  function cleanup() {
    if (destroyed) return;
    destroyed = true;
    overlay.removeEventListener('mousemove', onMouseMove);
    overlay.removeEventListener('click', onClick, true);
    document.removeEventListener('keydown', onKeyDown, true);
    host.remove();
    overlay.remove();
  }

  overlay.addEventListener('mousemove', onMouseMove);
  overlay.addEventListener('click', onClick, true);
  document.addEventListener('keydown', onKeyDown, true);

  const initial = getElementAtPoint(window.innerWidth / 2, window.innerHeight / 2, ignoreRoots);
  if (initial) setCurrent(initial);

  return { destroy: cleanup };
}

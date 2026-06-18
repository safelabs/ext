const RANDOM_CLASS_RE = /^[a-z]{1,3}[_-]?[a-z0-9]{5,}$/i;
const HASH_CLASS_RE = /^[a-f0-9]{6,}$/i;

function isStableId(id: string): boolean {
  if (!id) return false;
  if (HASH_CLASS_RE.test(id)) return false;
  if (/^\d+$/.test(id)) return false;
  if (id.length > 64) return false;
  return true;
}

function isUsefulClass(className: string): boolean {
  if (!className) return false;
  if (RANDOM_CLASS_RE.test(className)) return false;
  if (HASH_CLASS_RE.test(className)) return false;
  if (className.length > 48) return false;
  return true;
}

function getNthOfType(element: Element): number {
  const parent = element.parentElement;
  if (!parent) return 1;
  const tag = element.tagName;
  let index = 1;
  for (const sibling of parent.children) {
    if (sibling === element) return index;
    if (sibling.tagName === tag) index++;
  }
  return 1;
}

export function generateCssSelector(element: Element, root: Document | Element = document): string {
  if (element === root || element === document.documentElement) {
    return 'html';
  }

  const parts: string[] = [];
  let current: Element | null = element;

  while (current && current !== root && current !== document.documentElement) {
    const id = current.id;
    if (isStableId(id)) {
      parts.unshift(`#${CSS.escape(id)}`);
      break;
    }

    let part = current.tagName.toLowerCase();
    const classes = Array.from(current.classList).filter(isUsefulClass);
    if (classes.length > 0) {
      part += classes.slice(0, 2).map((c) => `.${CSS.escape(c)}`).join('');
    } else {
      part += `:nth-of-type(${getNthOfType(current)})`;
    }
    parts.unshift(part);
    current = current.parentElement;
  }

  return parts.join(' > ');
}

export function generateXPath(element: Element, root: Document | Element = document): string {
  if (element === document.documentElement) return '/html';

  const segments: string[] = [];
  let current: Element | null = element;

  while (current && current !== root && current.nodeType === Node.ELEMENT_NODE) {
    const tag = current.tagName.toLowerCase();
    const parent: Element | null = current.parentElement;
    if (!parent) break;

    if (isStableId(current.id)) {
      segments.unshift(`//*[@id="${current.id.replace(/"/g, '\\"')}"]`);
      break;
    }

    let index = 1;
    for (const sibling of parent.children) {
      if (sibling === current) break;
      if (sibling.tagName === current.tagName) index++;
    }
    segments.unshift(`/${tag}[${index}]`);
    current = parent;
  }

  return segments.length > 0 ? segments.join('') : '/html/body';
}

export function querySelectorSafe(selector: string, root: Document | Element = document): Element | null {
  try {
    return root.querySelector(selector);
  } catch {
    return null;
  }
}

export function getElementAtPoint(
  x: number,
  y: number,
  ignoreRoots: HTMLElement[] = [],
): Element | null {
  const elements = document.elementsFromPoint(x, y);
  for (const el of elements) {
    if (!(el instanceof Element)) continue;
    if (ignoreRoots.some((root) => root.contains(el) || root === el)) continue;
    if (el.closest('[data-safelabs-ui]')) continue;
    return el;
  }
  return null;
}

export function getAdjacentSelectableElement(
  current: Element,
  direction: 'up' | 'down' | 'left' | 'right',
): Element | null {
  const rect = current.getBoundingClientRect();
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;
  const offset = Math.max(rect.width, rect.height, 20) + 4;

  const points: [number, number][] = [];
  switch (direction) {
    case 'up':
      points.push([centerX, rect.top - 2], [centerX, rect.top - offset]);
      break;
    case 'down':
      points.push([centerX, rect.bottom + 2], [centerX, rect.bottom + offset]);
      break;
    case 'left':
      points.push([rect.left - 2, centerY], [rect.left - offset, centerY]);
      break;
    case 'right':
      points.push([rect.right + 2, centerY], [rect.right + offset, centerY]);
      break;
  }

  for (const [x, y] of points) {
    const el = getElementAtPoint(x, y);
    if (el && el !== current && !current.contains(el) && !el.contains(current)) {
      return el;
    }
  }

  return current.parentElement;
}

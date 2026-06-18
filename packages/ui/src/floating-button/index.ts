import type { ReportType } from '@safelabs/core';
import { REPORT_TYPE_LABELS } from '@safelabs/core';

export interface FloatingButtonOptions {
  onClick: () => void;
}

export function createFloatingButton(options: FloatingButtonOptions): HTMLElement {
  const host = document.createElement('div');
  host.setAttribute('data-safelabs-ui', 'floating-button');
  const shadow = host.attachShadow({ mode: 'open' });

  const style = document.createElement('style');
  style.textContent = getFloatingButtonStyles();
  shadow.appendChild(style);

  const btn = document.createElement('button');
  btn.className = 'sl-floating-btn';
  btn.type = 'button';
  btn.title = 'Report content';
  btn.setAttribute('aria-label', 'Report content');
  btn.innerHTML = '🛡️';
  btn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    options.onClick();
  });

  shadow.appendChild(btn);
  return host;
}

function getFloatingButtonStyles(): string {
  return `
    :host { all: initial; }
    .sl-floating-btn {
      position: fixed; bottom: 24px; right: 24px; z-index: 2147483645;
      width: 52px; height: 52px; border-radius: 50%; border: none;
      background: #2563eb; color: #fff; box-shadow: 0 10px 40px rgba(0,0,0,0.15);
      cursor: pointer; display: flex; align-items: center; justify-content: center;
      font-size: 22px;
    }
    .sl-floating-btn:hover { transform: scale(1.05); background: #1d4ed8; }
    @media (prefers-color-scheme: dark) {
      .sl-floating-btn { background: #3b82f6; }
      .sl-floating-btn:hover { background: #60a5fa; }
    }
  `;
}

export function getReportTypeOptions(): { value: ReportType; label: string }[] {
  return (Object.entries(REPORT_TYPE_LABELS) as [ReportType, string][]).map(([value, label]) => ({
    value,
    label,
  }));
}

import {
  buildReportPayload,
  inferReportTypeFromElement,
  type ReportPayload,
  type ReportType,
} from '@safelabs/core';
import { getReportTypeOptions } from '../floating-button/index.js';
import { startElementPicker } from '../element-picker/index.js';
import { createScreenshotPreview, renderReportPreview } from '../report-preview/index.js';

export interface ReportOverlayCallbacks {
  onSubmit: (payload: ReportPayload) => Promise<{ ok: boolean; error?: string }>;
  onCaptureScreenshot: (rect?: { x: number; y: number; width: number; height: number }) => Promise<string | null>;
  onClose: () => void;
  getClientInfo: () => Promise<{ extensionVersion: string; browser: string; platform: string }>;
}

export interface ReportOverlayOptions {
  initialReportType?: ReportType;
  initialElement?: Element | null;
  startPicker?: boolean;
  callbacks: ReportOverlayCallbacks;
}

export interface ReportOverlayController {
  destroy: () => void;
  open: (options?: Partial<ReportOverlayOptions>) => void;
}

export function createReportOverlay(baseOptions: ReportOverlayOptions): ReportOverlayController {
  let host: HTMLElement | null = null;
  let picker: ReturnType<typeof startElementPicker> | null = null;
  const state = {
    reportType: baseOptions.initialReportType ?? 'page',
    reason: '',
    element: baseOptions.initialElement ?? null,
    includeScreenshot: true,
    screenshotDataUrl: undefined as string | undefined,
    screenshotType: 'viewport' as 'viewport' | 'crop' | 'full_page',
    submitting: false,
  };

  function destroy() {
    picker?.destroy();
    picker = null;
    host?.remove();
    host = null;
  }

  async function refreshScreenshot() {
    if (!state.includeScreenshot) {
      state.screenshotDataUrl = undefined;
      return;
    }
    const rect = state.element
      ? {
          x: state.element.getBoundingClientRect().x,
          y: state.element.getBoundingClientRect().y,
          width: state.element.getBoundingClientRect().width,
          height: state.element.getBoundingClientRect().height,
        }
      : undefined;
    state.screenshotType = rect && rect.width > 0 ? 'crop' : 'viewport';
    state.screenshotDataUrl =
      (await baseOptions.callbacks.onCaptureScreenshot(rect)) ?? undefined;
  }

  async function buildPayload(): Promise<ReportPayload> {
    const client = await baseOptions.callbacks.getClientInfo();
    return buildReportPayload({
      reportType: state.reportType,
      reason: state.reason,
      element: state.element,
      includeScreenshot: state.includeScreenshot,
      screenshotType: state.screenshotType,
      screenshotDataUrl: state.screenshotDataUrl,
      client,
    });
  }

  async function openPanel() {
    destroy();
    host = document.createElement('div');
    host.setAttribute('data-safelabs-ui', 'report-overlay');
    const shadow = host.attachShadow({ mode: 'open' });

    const style = document.createElement('style');
    style.textContent = getOverlayStyles();
    shadow.appendChild(style);

    const backdrop = document.createElement('div');
    backdrop.className = 'sl-overlay-backdrop';

    const panel = document.createElement('div');
    panel.className = 'sl-overlay-panel';
    panel.addEventListener('click', (e) => e.stopPropagation());
    panel.addEventListener('mousedown', (e) => e.stopPropagation());

    const header = document.createElement('div');
    header.className = 'sl-overlay-header';
    const title = document.createElement('h2');
    title.className = 'sl-overlay-title';
    title.textContent = 'Report content';
    const closeBtn = document.createElement('button');
    closeBtn.className = 'sl-btn sl-btn-ghost';
    closeBtn.type = 'button';
    closeBtn.textContent = '✕';
    closeBtn.setAttribute('aria-label', 'Close');
    header.append(title, closeBtn);

    const typeField = document.createElement('div');
    typeField.className = 'sl-field';
    const typeLabel = document.createElement('label');
    typeLabel.className = 'sl-label';
    typeLabel.textContent = 'Report type';
    const typeSelect = document.createElement('select');
    typeSelect.className = 'sl-select';
    for (const opt of getReportTypeOptions()) {
      const option = document.createElement('option');
      option.value = opt.value;
      option.textContent = opt.label;
      typeSelect.appendChild(option);
    }
    typeSelect.value = state.reportType;
    typeField.append(typeLabel, typeSelect);

    const reasonField = document.createElement('div');
    reasonField.className = 'sl-field';
    const reasonLabel = document.createElement('label');
    reasonLabel.className = 'sl-label';
    reasonLabel.textContent = 'Reason (optional)';
    const reasonInput = document.createElement('textarea');
    reasonInput.className = 'sl-textarea';
    reasonInput.placeholder = 'Why are you reporting this?';
    reasonInput.value = state.reason;
    reasonField.append(reasonLabel, reasonInput);

    const pickerRow = document.createElement('div');
    pickerRow.className = 'sl-field';
    const pickBtn = document.createElement('button');
    pickBtn.className = 'sl-btn';
    pickBtn.type = 'button';
    pickBtn.textContent = state.element ? 'Re-select element' : 'Pick element on page';
    pickerRow.appendChild(pickBtn);

    const screenshotRow = document.createElement('div');
    screenshotRow.className = 'sl-field sl-checkbox-row';
    const screenshotCheck = document.createElement('input');
    screenshotCheck.type = 'checkbox';
    screenshotCheck.id = 'sl-include-screenshot';
    screenshotCheck.checked = state.includeScreenshot;
    const screenshotLabel = document.createElement('label');
    screenshotLabel.htmlFor = 'sl-include-screenshot';
    screenshotLabel.textContent = 'Include screenshot';
    screenshotRow.append(screenshotCheck, screenshotLabel);

    const previewField = document.createElement('div');
    previewField.className = 'sl-field';
    const previewLabel = document.createElement('label');
    previewLabel.className = 'sl-label';
    previewLabel.textContent = 'Preview';
    const previewBox = document.createElement('div');
    previewBox.className = 'sl-preview';
    previewField.append(previewLabel, previewBox);

    const statusBox = document.createElement('div');
    statusBox.style.display = 'none';

    const actions = document.createElement('div');
    actions.className = 'sl-actions';
    const cancelBtn = document.createElement('button');
    cancelBtn.className = 'sl-btn';
    cancelBtn.type = 'button';
    cancelBtn.textContent = 'Cancel';
    const submitBtn = document.createElement('button');
    submitBtn.className = 'sl-btn sl-btn-primary';
    submitBtn.type = 'button';
    submitBtn.textContent = 'Submit report';
    actions.append(cancelBtn, submitBtn);

    panel.append(header, typeField, reasonField, pickerRow, screenshotRow, previewField, statusBox, actions);
    backdrop.appendChild(panel);
    shadow.appendChild(backdrop);
    document.documentElement.appendChild(host);

    async function updatePreview() {
      const payload = await buildPayload();
      previewBox.textContent = renderReportPreview(payload, state.includeScreenshot);
      if (state.includeScreenshot && state.screenshotDataUrl) {
        const existing = previewBox.querySelector('img');
        if (!existing) {
          previewBox.insertAdjacentHTML('beforeend', createScreenshotPreview(state.screenshotDataUrl));
        }
      } else {
        previewBox.querySelector('img')?.remove();
      }
    }

    typeSelect.addEventListener('change', () => {
      state.reportType = typeSelect.value as ReportType;
      void updatePreview();
    });

    reasonInput.addEventListener('input', () => {
      state.reason = reasonInput.value;
      void updatePreview();
    });

    screenshotCheck.addEventListener('change', async () => {
      state.includeScreenshot = screenshotCheck.checked;
      await refreshScreenshot();
      await updatePreview();
    });

    pickBtn.addEventListener('click', () => {
      host!.style.display = 'none';
      picker?.destroy();
      picker = startElementPicker({
        ignoreRoots: [host!],
        onSelect: async (el) => {
          picker = null;
          host!.style.display = '';
          state.element = el;
          state.reportType = inferReportTypeFromElement(el);
          typeSelect.value = state.reportType;
          await refreshScreenshot();
          await updatePreview();
        },
        onCancel: () => {
          picker = null;
          host!.style.display = '';
        },
      });
    });

    const close = () => {
      destroy();
      baseOptions.callbacks.onClose();
    };

    closeBtn.addEventListener('click', close);
    cancelBtn.addEventListener('click', close);
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) close();
    });

    submitBtn.addEventListener('click', async () => {
      if (state.submitting) return;
      state.submitting = true;
      submitBtn.textContent = 'Submitting…';
      submitBtn.disabled = true;

      try {
        const payload = await buildPayload();
        const result = await baseOptions.callbacks.onSubmit(payload);
        statusBox.style.display = 'block';
        if (result.ok) {
          statusBox.className = 'sl-status sl-status-success';
          statusBox.textContent = 'Report submitted successfully.';
          setTimeout(close, 1500);
        } else {
          statusBox.className = 'sl-status sl-status-error';
          statusBox.textContent = result.error ?? 'Submission failed. Report queued for retry.';
          submitBtn.disabled = false;
          submitBtn.textContent = 'Submit report';
        }
      } catch (err) {
        statusBox.style.display = 'block';
        statusBox.className = 'sl-status sl-status-error';
        statusBox.textContent = err instanceof Error ? err.message : 'Submission failed';
        submitBtn.disabled = false;
        submitBtn.textContent = 'Submit report';
      } finally {
        state.submitting = false;
      }
    });

    document.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Escape' && host) close();
      },
      { once: false },
    );

    await refreshScreenshot();
    await updatePreview();

    if (baseOptions.startPicker) {
      pickBtn.click();
    }
  }

  return {
    destroy,
    open: (options) => {
      if (options?.initialReportType) state.reportType = options.initialReportType;
      if (options?.initialElement !== undefined) state.element = options.initialElement;
      void openPanel();
    },
  };
}

function getOverlayStyles(): string {
  return `
    :host { all: initial; }
    .sl-overlay-backdrop {
      position: fixed; inset: 0; background: rgba(0,0,0,0.45); z-index: 2147483646;
      display: flex; align-items: center; justify-content: center; padding: 16px;
    }
    .sl-overlay-panel {
      background: #fff; border-radius: 10px; box-shadow: 0 10px 40px rgba(0,0,0,0.15);
      width: min(420px, 100%); max-height: min(90vh, 640px); overflow: auto; padding: 20px;
      border: 1px solid #e4e4e7; font: 14px system-ui, sans-serif; color: #18181b;
    }
    .sl-overlay-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px; }
    .sl-overlay-title { font-size: 18px; font-weight: 700; margin: 0; }
    .sl-btn {
      display: inline-flex; align-items: center; justify-content: center; gap: 6px;
      padding: 8px 14px; border-radius: 8px; border: 1px solid #e4e4e7;
      background: #fff; color: #18181b; cursor: pointer; font: inherit;
    }
    .sl-btn:hover { background: #f4f4f5; }
    .sl-btn-primary { background: #2563eb; border-color: #2563eb; color: #fff; }
    .sl-btn-primary:hover { background: #1d4ed8; }
    .sl-btn-ghost { border-color: transparent; background: transparent; }
    .sl-input, .sl-select, .sl-textarea {
      width: 100%; padding: 8px 10px; border: 1px solid #e4e4e7; border-radius: 8px;
      background: #fff; color: #18181b; font: inherit;
    }
    .sl-textarea { min-height: 72px; resize: vertical; }
    .sl-label { display: block; margin-bottom: 6px; font-weight: 600; font-size: 13px; }
    .sl-field { margin-bottom: 14px; }
    .sl-checkbox-row { display: flex; align-items: center; gap: 8px; }
    .sl-preview {
      background: #f4f4f5; border: 1px solid #e4e4e7; border-radius: 8px; padding: 10px;
      font-size: 12px; font-family: ui-monospace, monospace; white-space: pre-wrap;
      word-break: break-word; max-height: 180px; overflow: auto;
    }
    .sl-preview img { max-width: 100%; border-radius: 6px; margin-top: 8px; }
    .sl-actions { display: flex; gap: 8px; justify-content: flex-end; margin-top: 16px; }
    .sl-status { padding: 8px 10px; border-radius: 8px; font-size: 13px; margin-top: 10px; }
    .sl-status-success { background: #dcfce7; color: #166534; }
    .sl-status-error { background: #fee2e2; color: #991b1b; }
    @media (prefers-color-scheme: dark) {
      .sl-overlay-panel { background: #18181b; color: #fafafa; border-color: #3f3f46; }
      .sl-btn { background: #18181b; color: #fafafa; border-color: #3f3f46; }
      .sl-btn:hover { background: #27272a; }
      .sl-btn-primary { background: #3b82f6; border-color: #3b82f6; }
      .sl-input, .sl-select, .sl-textarea { background: #18181b; color: #fafafa; border-color: #3f3f46; }
      .sl-preview { background: #27272a; border-color: #3f3f46; }
      .sl-status-success { background: #14532d; color: #bbf7d0; }
      .sl-status-error { background: #7f1d1d; color: #fecaca; }
    }
  `;
}

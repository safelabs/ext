import type { ReportPayload, ReportType } from '@safelabs/core';
import { MESSAGE_TYPES } from '@safelabs/browser-adapter';
import { createFloatingButton, createReportOverlay } from '@safelabs/ui';
import browser from 'webextension-polyfill';

const UI_ROOT_ID = 'safelabs-report-root';

interface OpenReportMessage {
  type: typeof MESSAGE_TYPES.OPEN_REPORT;
  payload?: {
    reportType?: ReportType;
    pickElement?: boolean;
  };
}

function getOrCreateRoot(): HTMLElement {
  let root = document.getElementById(UI_ROOT_ID);
  if (!root) {
    root = document.createElement('div');
    root.id = UI_ROOT_ID;
    root.setAttribute('data-safelabs-ui', 'root');
    document.documentElement.appendChild(root);
  }
  return root;
}

async function getClientInfo() {
  const response = await browser.runtime.sendMessage({ type: MESSAGE_TYPES.GET_CONFIG });
  if (response?.ok && response.data) {
    const { extensionVersion, browser: browserInfo } = response.data as {
      extensionVersion: string;
      browser: { name: string; version: string; platform: string };
    };
    return {
      extensionVersion,
      browser: `${browserInfo.name} ${browserInfo.version}`,
      platform: browserInfo.platform,
    };
  }
  return {
    extensionVersion: '1.0.0',
    browser: navigator.userAgent,
    platform: navigator.platform,
  };
}

async function cropDataUrl(
  dataUrl: string,
  rect: { x: number; y: number; width: number; height: number },
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scaleX = img.width / window.innerWidth;
      const scaleY = img.height / window.innerHeight;
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(rect.width));
      canvas.height = Math.max(1, Math.round(rect.height));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.drawImage(
        img,
        rect.x * scaleX,
        rect.y * scaleY,
        rect.width * scaleX,
        rect.height * scaleY,
        0,
        0,
        canvas.width,
        canvas.height,
      );
      resolve(canvas.toDataURL('image/jpeg', 0.75));
    };
    img.onerror = () => reject(new Error('Failed to load screenshot'));
    img.src = dataUrl;
  });
}

async function captureScreenshot(rect?: { x: number; y: number; width: number; height: number }) {
  const response = await browser.runtime.sendMessage({
    type: MESSAGE_TYPES.CAPTURE_SCREENSHOT,
    payload: undefined,
  });
  if (!response?.ok || !response.data) return null;
  const dataUrl = response.data as string;
  if (rect && rect.width > 0 && rect.height > 0) {
    try {
      return await cropDataUrl(dataUrl, rect);
    } catch {
      return dataUrl;
    }
  }
  return dataUrl;
}

async function submitReport(payload: ReportPayload) {
  const response = await browser.runtime.sendMessage({
    type: MESSAGE_TYPES.SUBMIT_REPORT,
    payload,
  });
  return {
    ok: !!response?.ok,
    error: response?.error as string | undefined,
  };
}

function initContentScript() {
  if (document.documentElement.getAttribute('data-safelabs-injected')) return;
  document.documentElement.setAttribute('data-safelabs-injected', 'true');

  const root = getOrCreateRoot();
  const overlay = createReportOverlay({
    callbacks: {
      onSubmit: submitReport,
      onCaptureScreenshot: captureScreenshot,
      onClose: () => {},
      getClientInfo,
    },
  });

  const floatingBtn = createFloatingButton({
    onClick: () => overlay.open({ initialReportType: 'page' }),
  });
  root.appendChild(floatingBtn);

  browser.runtime.onMessage.addListener((message) => {
    const msg = message as OpenReportMessage;
    if (msg.type === MESSAGE_TYPES.OPEN_REPORT) {
      overlay.open({
        initialReportType: msg.payload?.reportType,
        startPicker: msg.payload?.pickElement,
      });
    }
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initContentScript);
} else {
  initContentScript();
}

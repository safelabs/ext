import { ApiClient } from '@safelabs/core';
import type { ReportPayload } from '@safelabs/core';
import browser from 'webextension-polyfill';
import type { BrowserAdapter, BrowserInfo, MessageRequest, MessageResponse, ScreenshotResult } from './browser-api.js';
import { MESSAGE_TYPES } from './browser-api.js';

const DEFAULT_API_URL = 'http://localhost:3847';

function createStorageAdapter() {
  return {
    async get<T>(key: string): Promise<T | undefined> {
      const result = await browser.storage.local.get(key);
      return result[key] as T | undefined;
    },
    async set(key: string, value: unknown): Promise<void> {
      await browser.storage.local.set({ [key]: value });
    },
    async remove(key: string): Promise<void> {
      await browser.storage.local.remove(key);
    },
  };
}

async function getApiClient(): Promise<ApiClient> {
  const storage = createStorageAdapter();
  const config = await storage.get<{ apiBaseUrl?: string }>('config');
  const baseUrl = config?.apiBaseUrl ?? DEFAULT_API_URL;
  return new ApiClient({ storage, baseUrl });
}

async function getBrowserInfo(): Promise<BrowserInfo> {
  const ua = navigator.userAgent;
  let name = 'unknown';
  if (ua.includes('Firefox/')) name = 'Firefox';
  else if (ua.includes('Edg/')) name = 'Edge';
  else if (ua.includes('Chrome/')) name = 'Chrome';
  else if (ua.includes('Brave')) name = 'Brave';

  const versionMatch = ua.match(/(Firefox|Edg|Chrome)\/([\d.]+)/);
  return {
    name,
    version: versionMatch?.[2] ?? 'unknown',
    platform: navigator.platform ?? 'unknown',
  };
}

async function captureVisibleTab(tabId?: number): Promise<string | null> {
  try {
    const targetTabId = tabId ?? (await browser.tabs.query({ active: true, currentWindow: true }))[0]?.id;
    if (targetTabId === undefined) return null;

    const dataUrl = await browser.tabs.captureVisibleTab(undefined, {
      format: 'jpeg',
      quality: 75,
    });
    return dataUrl;
  } catch {
    return null;
  }
}

export function createBrowserAdapter(manifestVersion: string): BrowserAdapter {
  const storage = createStorageAdapter();

  return {
    extensionVersion: manifestVersion,

    getBrowserInfo,
    getApiBaseUrl: async () => {
      const config = await storage.get<{ apiBaseUrl?: string }>('config');
      return config?.apiBaseUrl ?? DEFAULT_API_URL;
    },
    captureVisibleTab,
    captureCrop: async (tabId, _rect) => captureVisibleTab(tabId),
    submitReport: async (payload: ReportPayload) => {
      const client = await getApiClient();
      const result = await client.submitReport(payload);
      return { ok: result.ok, data: result, error: result.error };
    },
    processQueue: async () => {
      const client = await getApiClient();
      const result = await client.processQueue();
      return { ok: true, data: result };
    },
    getStorageAdapter: () => storage,
    sendToBackground: async <T>(message: MessageRequest): Promise<MessageResponse<T>> => {
      try {
        const response = await browser.runtime.sendMessage(message);
        return (response as MessageResponse<T>) ?? { ok: false, error: 'No response' };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'Message failed' };
      }
    },
    onMessage: (handler) => {
      browser.runtime.onMessage.addListener((message: unknown, sender: browser.Runtime.MessageSender) => {
        return Promise.resolve(handler(message as MessageRequest, sender));
      });
    },
    createContextMenus: async () => {
      await browser.contextMenus.removeAll();
      browser.contextMenus.create({
        id: 'safelabs-report-page',
        title: 'Report this page',
        contexts: ['page', 'frame'],
      });
      browser.contextMenus.create({
        id: 'safelabs-report-element',
        title: 'Report this element',
        contexts: ['all'],
      });
      browser.contextMenus.create({
        id: 'safelabs-report-ad',
        title: 'Report ad/popup',
        contexts: ['all'],
      });
    },
    injectContentScript: async (tabId: number) => {
      await browser.scripting.executeScript({
        target: { tabId },
        files: ['content-script.js'],
      });
    },
    openReportOverlay: async (tabId, options) => {
      await browser.tabs.sendMessage(tabId, {
        type: MESSAGE_TYPES.OPEN_REPORT,
        payload: options,
      });
    },
  };
}

export async function setupBackgroundHandlers(manifestVersion: string): Promise<void> {
  const adapter = createBrowserAdapter(manifestVersion);

  await adapter.createContextMenus();

  browser.contextMenus.onClicked.addListener(async (info, tab) => {
    if (!tab?.id) return;
    const tabId = tab.id;

    let reportType: import('@safelabs/core').ReportType | undefined;
    let pickElement = false;

    switch (info.menuItemId) {
      case 'safelabs-report-page':
        reportType = 'page';
        break;
      case 'safelabs-report-element':
        pickElement = true;
        break;
      case 'safelabs-report-ad':
        reportType = 'ad';
        break;
      default:
        return;
    }

    try {
      await adapter.openReportOverlay(tabId, { reportType, pickElement });
    } catch {
      await adapter.injectContentScript(tabId);
      await adapter.openReportOverlay(tabId, { reportType, pickElement });
    }
  });

  browser.alarms.create('process-queue', { periodInMinutes: 5 });
  browser.alarms.onAlarm.addListener(async (alarm) => {
    if (alarm.name === 'process-queue') {
      await adapter.processQueue();
    }
  });

  adapter.onMessage(async (message, _sender) => {
    switch (message.type) {
      case MESSAGE_TYPES.SUBMIT_REPORT: {
        const payload = message.payload as ReportPayload;
        return adapter.submitReport(payload);
      }
      case MESSAGE_TYPES.PROCESS_QUEUE:
        return adapter.processQueue();
      case MESSAGE_TYPES.CAPTURE_SCREENSHOT: {
        const tabId = (_sender as { tab?: { id?: number } })?.tab?.id;
        const dataUrl = await adapter.captureVisibleTab(tabId);
        return { ok: !!dataUrl, data: dataUrl };
      }
      case MESSAGE_TYPES.GET_CONFIG: {
        const apiBaseUrl = await adapter.getApiBaseUrl();
        const browserInfo = await adapter.getBrowserInfo();
        return {
          ok: true,
          data: {
            apiBaseUrl,
            extensionVersion: adapter.extensionVersion,
            browser: browserInfo,
          },
        };
      }
      case MESSAGE_TYPES.PING:
        return { ok: true, data: 'pong' };
      default:
        return { ok: false, error: `Unknown message type: ${message.type}` };
    }
  });

  await adapter.processQueue();
}

export { MESSAGE_TYPES };
export type { BrowserAdapter, BrowserInfo, MessageRequest, MessageResponse, ScreenshotResult };

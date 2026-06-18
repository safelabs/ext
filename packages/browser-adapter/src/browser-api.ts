import type { ReportPayload, ReportType } from '@safelabs/core';
import type { StorageAdapter } from '@safelabs/core';

export interface BrowserInfo {
  name: string;
  version: string;
  platform: string;
}

export interface ScreenshotResult {
  dataUrl: string;
  type: 'viewport' | 'crop' | 'full_page';
}

export interface MessageRequest {
  type: string;
  payload?: unknown;
}

export interface MessageResponse<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
}

export interface BrowserAdapter {
  readonly extensionVersion: string;
  getBrowserInfo(): Promise<BrowserInfo>;
  getApiBaseUrl(): Promise<string>;
  captureVisibleTab(tabId?: number): Promise<string | null>;
  captureCrop(tabId: number | undefined, rect: { x: number; y: number; width: number; height: number }): Promise<string | null>;
  submitReport(payload: ReportPayload): Promise<MessageResponse>;
  processQueue(): Promise<MessageResponse<{ processed: number; failed: number }>>;
  getStorageAdapter(): StorageAdapter;
  sendToBackground<T>(message: MessageRequest): Promise<MessageResponse<T>>;
  onMessage(handler: (message: MessageRequest, sender: unknown) => Promise<MessageResponse> | MessageResponse): void;
  createContextMenus(): Promise<void>;
  injectContentScript(tabId: number): Promise<void>;
  openReportOverlay(tabId: number, options: { reportType?: ReportType; pickElement?: boolean }): Promise<void>;
}

export const MESSAGE_TYPES = {
  SUBMIT_REPORT: 'SUBMIT_REPORT',
  PROCESS_QUEUE: 'PROCESS_QUEUE',
  CAPTURE_SCREENSHOT: 'CAPTURE_SCREENSHOT',
  GET_CONFIG: 'GET_CONFIG',
  OPEN_REPORT: 'OPEN_REPORT',
  PING: 'PING',
} as const;

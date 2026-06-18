export type ReportType =
  | 'page'
  | 'ad'
  | 'popup'
  | 'iframe'
  | 'image'
  | 'video'
  | 'script'
  | 'selected_area'
  | 'other';

export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PageInfo {
  url: string;
  title: string;
  referrer: string;
}

export interface ElementInfo {
  tagName: string;
  selector: string;
  xpath: string;
  boundingBox: BoundingBox;
  attributes: Record<string, string>;
  resourceUrls: string[];
  iframeAncestry?: string[];
  textSnippet?: string;
}

export interface ResourceEntry {
  name: string;
  initiatorType: string;
  transferSize: number;
  duration: number;
}

export interface ScreenshotInfo {
  included: boolean;
  type: 'full_page' | 'viewport' | 'crop';
  dataUrl?: string;
}

export interface ClientInfo {
  extensionVersion: string;
  browser: string;
  platform: string;
}

export interface ReportPayload {
  reportId: string;
  reportType: ReportType;
  reason?: string;
  page: PageInfo;
  element?: ElementInfo;
  resources: ResourceEntry[];
  screenshot: ScreenshotInfo;
  client: ClientInfo;
  createdAt: string;
}

export interface QueuedReport {
  payload: ReportPayload;
  attempts: number;
  lastAttemptAt?: string;
  nextRetryAt: string;
}

export interface ReportDraft {
  reportType: ReportType;
  reason?: string;
  element?: Element | null;
  includeScreenshot: boolean;
  screenshotType: ScreenshotInfo['type'];
}

export const REPORT_TYPE_LABELS: Record<ReportType, string> = {
  page: 'Whole page',
  ad: 'Advertisement',
  popup: 'Popup / Modal',
  iframe: 'Iframe / Embed',
  image: 'Image',
  video: 'Video',
  script: 'Script / Resource',
  selected_area: 'Selected area',
  other: 'Other',
};

export function generateReportId(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function inferReportTypeFromElement(element: Element | null | undefined): ReportType {
  if (!element || element === document.documentElement || element === document.body) {
    return 'page';
  }
  const tag = element.tagName.toLowerCase();
  if (tag === 'iframe' || tag === 'embed' || tag === 'object') return 'iframe';
  if (tag === 'img' || tag === 'picture' || tag === 'svg') return 'image';
  if (tag === 'video' || tag === 'audio') return 'video';
  if (tag === 'script' || tag === 'link') return 'script';

  const role = element.getAttribute('role');
  const ariaModal = element.getAttribute('aria-modal');
  const classList = element.className?.toString().toLowerCase() ?? '';
  if (
    ariaModal === 'true' ||
    role === 'dialog' ||
    classList.includes('modal') ||
    classList.includes('popup') ||
    classList.includes('overlay')
  ) {
    return 'popup';
  }

  if (
    classList.includes('ad') ||
    classList.includes('advert') ||
    classList.includes('sponsor') ||
    element.getAttribute('data-ad') !== null
  ) {
    return 'ad';
  }

  return 'other';
}

import type { BoundingBox, ClientInfo, ElementInfo, PageInfo, ReportPayload, ReportType } from './report-models.js';
import { generateReportId } from './report-models.js';
import { generateCssSelector, generateXPath } from './dom-selector.js';
import { getSafeTextSnippet, redactAttributes, isSensitiveElement } from './privacy-redactor.js';
import { extractResourceUrlsFromElement, mapRelatedResources } from './resource-mapper.js';
import { getPageBaseUrl } from './url-normalizer.js';

const SAFE_ATTRS = [
  'id',
  'class',
  'role',
  'aria-label',
  'aria-modal',
  'type',
  'rel',
  'alt',
  'title',
  'data-ad',
  'data-testid',
  'width',
  'height',
];

export function getBoundingBox(element: Element): BoundingBox {
  const rect = element.getBoundingClientRect();
  return {
    x: Math.round(rect.x + window.scrollX),
    y: Math.round(rect.y + window.scrollY),
    width: Math.round(rect.width),
    height: Math.round(rect.height),
  };
}

export function extractSafeAttributes(element: Element): Record<string, string> {
  if (isSensitiveElement(element)) return {};

  const attrs: Record<string, string> = {};
  for (const name of SAFE_ATTRS) {
    const value = element.getAttribute(name);
    if (value) attrs[name] = value;
  }

  for (const attr of ['src', 'href', 'poster', 'action'] as const) {
    const value = element.getAttribute(attr);
    if (value) attrs[attr] = value;
  }

  return redactAttributes(attrs);
}

export function getIframeAncestry(element: Element): string[] {
  const ancestry: string[] = [];
  let current: Element | null = element;
  while (current) {
    if (current instanceof HTMLIFrameElement && current.src) {
      ancestry.unshift(current.src);
    }
    const root = current.getRootNode();
    if (root instanceof ShadowRoot) {
      current = root.host;
    } else {
      current = current.parentElement;
    }
  }
  return ancestry;
}

export function extractElementInfo(element: Element): ElementInfo {
  const base = getPageBaseUrl();
  return {
    tagName: element.tagName.toLowerCase(),
    selector: generateCssSelector(element),
    xpath: generateXPath(element),
    boundingBox: getBoundingBox(element),
    attributes: extractSafeAttributes(element),
    resourceUrls: extractResourceUrlsFromElement(element, base),
    iframeAncestry: getIframeAncestry(element),
    textSnippet: getSafeTextSnippet(element),
  };
}

export function extractPageInfo(): PageInfo {
  return {
    url: getPageBaseUrl(),
    title: typeof document !== 'undefined' ? document.title : '',
    referrer: typeof document !== 'undefined' ? document.referrer : '',
  };
}

export interface BuildReportOptions {
  reportType: ReportType;
  reason?: string;
  element?: Element | null;
  includeScreenshot?: boolean;
  screenshotType?: 'full_page' | 'viewport' | 'crop';
  screenshotDataUrl?: string;
  client: Omit<ClientInfo, 'extensionVersion'> & { extensionVersion: string };
}

export function buildReportPayload(options: BuildReportOptions): ReportPayload {
  const page = extractPageInfo();
  const element = options.element ?? null;
  const elementInfo = element ? extractElementInfo(element) : undefined;
  const resources = element ? mapRelatedResources(element) : [];

  return {
    reportId: generateReportId(),
    reportType: options.reportType,
    reason: options.reason?.trim() || undefined,
    page,
    element: elementInfo,
    resources,
    screenshot: {
      included: !!options.includeScreenshot && !!options.screenshotDataUrl,
      type: options.screenshotType ?? 'viewport',
      dataUrl: options.includeScreenshot ? options.screenshotDataUrl : undefined,
    },
    client: options.client,
    createdAt: new Date().toISOString(),
  };
}

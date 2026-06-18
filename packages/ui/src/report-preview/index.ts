import type { ReportPayload } from '@safelabs/core';
import { redactText } from '@safelabs/core';

export function renderReportPreview(payload: ReportPayload, includeScreenshot: boolean): string {
  const preview = {
    reportId: payload.reportId,
    reportType: payload.reportType,
    reason: payload.reason,
    page: payload.page,
    element: payload.element
      ? {
          tagName: payload.element.tagName,
          selector: payload.element.selector,
          boundingBox: payload.element.boundingBox,
          resourceUrls: payload.element.resourceUrls?.slice(0, 5),
          textSnippet: payload.element.textSnippet
            ? redactText(payload.element.textSnippet).slice(0, 120)
            : undefined,
        }
      : undefined,
    resources: payload.resources.slice(0, 5),
    screenshot: {
      included: includeScreenshot && payload.screenshot.included,
      type: payload.screenshot.type,
    },
    client: payload.client,
    createdAt: payload.createdAt,
  };

  return JSON.stringify(preview, null, 2);
}

export function createScreenshotPreview(dataUrl: string | undefined): string {
  if (!dataUrl) return '';
  return `<img src="${dataUrl}" alt="Screenshot preview" />`;
}

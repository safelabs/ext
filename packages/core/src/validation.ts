import type { ReportPayload } from './report-models.js';

const VALID_REPORT_TYPES = new Set([
  'page',
  'ad',
  'popup',
  'iframe',
  'image',
  'video',
  'script',
  'selected_area',
  'other',
]);

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateReportPayload(payload: unknown): ValidationResult {
  const errors: string[] = [];

  if (!payload || typeof payload !== 'object') {
    return { valid: false, errors: ['Payload must be an object'] };
  }

  const p = payload as Partial<ReportPayload>;

  if (!p.reportId || typeof p.reportId !== 'string' || p.reportId.length < 8) {
    errors.push('reportId is required');
  }

  if (!p.reportType || !VALID_REPORT_TYPES.has(p.reportType)) {
    errors.push('reportType is invalid');
  }

  if (!p.page || typeof p.page.url !== 'string' || !p.page.url) {
    errors.push('page.url is required');
  }

  if (!p.createdAt || Number.isNaN(Date.parse(p.createdAt))) {
    errors.push('createdAt must be a valid ISO date');
  }

  if (!p.client || typeof p.client.extensionVersion !== 'string') {
    errors.push('client.extensionVersion is required');
  }

  if (p.screenshot?.included && !p.screenshot.dataUrl) {
    errors.push('screenshot.dataUrl required when screenshot.included is true');
  }

  if (p.element) {
    if (!p.element.tagName) errors.push('element.tagName is required');
    if (!p.element.selector) errors.push('element.selector is required');
    if (!p.element.boundingBox) errors.push('element.boundingBox is required');
  }

  return { valid: errors.length === 0, errors };
}

export function assertValidReportPayload(payload: unknown): asserts payload is ReportPayload {
  const result = validateReportPayload(payload);
  if (!result.valid) {
    throw new Error(`Invalid report payload: ${result.errors.join(', ')}`);
  }
}

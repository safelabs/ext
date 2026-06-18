import { describe, expect, it } from 'vitest';
import { validateReportPayload } from '../src/validation.js';
import type { ReportPayload } from '../src/report-models.js';

function makePayload(overrides: Partial<ReportPayload> = {}): ReportPayload {
  return {
    reportId: 'abcd1234efgh5678',
    reportType: 'page',
    page: { url: 'https://example.com', title: 'Example', referrer: '' },
    resources: [],
    screenshot: { included: false, type: 'viewport' },
    client: { extensionVersion: '1.0.0', browser: 'Chrome', platform: 'Win32' },
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

describe('validateReportPayload', () => {
  it('accepts valid payload', () => {
    const result = validateReportPayload(makePayload());
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('rejects missing reportId', () => {
    const result = validateReportPayload(makePayload({ reportId: '' }));
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes('reportId'))).toBe(true);
  });

  it('rejects invalid reportType', () => {
    const result = validateReportPayload(makePayload({ reportType: 'invalid' as ReportPayload['reportType'] }));
    expect(result.valid).toBe(false);
  });

  it('requires screenshot data when included', () => {
    const result = validateReportPayload(
      makePayload({ screenshot: { included: true, type: 'viewport' } }),
    );
    expect(result.valid).toBe(false);
  });
});

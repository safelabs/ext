import { describe, expect, it } from 'vitest';
import { normalizeUrl, normalizeUrlList } from '../src/url-normalizer.js';

describe('normalizeUrl', () => {
  it('normalizes absolute URLs', () => {
    const result = normalizeUrl('https://example.com/path?token=secret123456789012345678901234567890');
    expect(result).toContain('example.com');
    expect(decodeURIComponent(result!)).toContain('[REDACTED]');
  });

  it('rejects javascript URLs', () => {
    expect(normalizeUrl('javascript:alert(1)')).toBeNull();
  });

  it('resolves relative URLs', () => {
    const result = normalizeUrl('/images/logo.png', 'https://example.com/page');
    expect(result).toBe('https://example.com/images/logo.png');
  });

  it('deduplicates URL lists', () => {
    const list = normalizeUrlList(['https://a.com/x', 'https://a.com/x', 'https://b.com/y']);
    expect(list).toHaveLength(2);
  });
});

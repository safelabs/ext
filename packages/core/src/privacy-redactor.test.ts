import { describe, expect, it } from 'vitest';
import { redactText, redactUrl, redactAttributes } from '../src/privacy-redactor.js';

describe('privacy redactor', () => {
  it('redacts emails', () => {
    expect(redactText('Contact user@example.com now')).toContain('[REDACTED_EMAIL]');
  });

  it('redacts phone numbers', () => {
    expect(redactText('Call 555-123-4567')).toContain('[REDACTED_PHONE]');
  });

  it('redacts long tokens', () => {
    const token = 'a'.repeat(40);
    expect(redactText(`key=${token}`)).toContain('[REDACTED_TOKEN]');
  });

  it('redacts sensitive query params in URLs', () => {
    const url = redactUrl('https://example.com?token=abcdefghijklmnop');
    expect(decodeURIComponent(url)).toContain('[REDACTED]');
  });

  it('redacts sensitive attributes', () => {
    const attrs = redactAttributes({ value: 'secret', href: 'https://x.com?token=abc' });
    expect(attrs.value).toBe('[REDACTED]');
  });
});

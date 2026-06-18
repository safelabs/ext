const SENSITIVE_QUERY_PARAMS = new Set([
  'token',
  'access_token',
  'auth',
  'authorization',
  'api_key',
  'apikey',
  'key',
  'secret',
  'password',
  'passwd',
  'session',
  'sessionid',
  'sid',
  'jwt',
  'bearer',
  'code',
  'oauth_token',
  'refresh_token',
]);

const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const PHONE_RE = /\b(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b/g;
const LONG_TOKEN_RE = /\b[A-Za-z0-9_-]{32,}\b/g;

export function redactText(text: string): string {
  if (!text) return text;
  return text
    .replace(EMAIL_RE, '[REDACTED_EMAIL]')
    .replace(PHONE_RE, '[REDACTED_PHONE]')
    .replace(LONG_TOKEN_RE, '[REDACTED_TOKEN]');
}

export function redactUrl(url: string): string {
  if (!url) return url;
  try {
    const parsed = new URL(url, 'http://placeholder.local');
    const isRelative = !url.includes('://');
    for (const key of [...parsed.searchParams.keys()]) {
      if (SENSITIVE_QUERY_PARAMS.has(key.toLowerCase())) {
        parsed.searchParams.set(key, '[REDACTED]');
      } else {
        const value = parsed.searchParams.get(key);
        if (value && LONG_TOKEN_RE.test(value)) {
          parsed.searchParams.set(key, '[REDACTED]');
        }
      }
    }
    let result = parsed.toString();
    if (isRelative) {
      result = result.replace(/^https?:\/\/placeholder\.local/, '');
    }
    return redactText(result);
  } catch {
    return redactText(url);
  }
}

export function redactAttributes(attrs: Record<string, string>): Record<string, string> {
  const sensitiveNames = new Set([
    'value',
    'data-token',
    'data-auth',
    'data-api-key',
    'autocomplete',
  ]);
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(attrs)) {
    const lower = key.toLowerCase();
    if (sensitiveNames.has(lower) || lower.includes('password') || lower.includes('token')) {
      result[key] = '[REDACTED]';
    } else if (lower === 'href' || lower === 'src' || lower === 'action') {
      result[key] = redactUrl(value);
    } else {
      result[key] = redactText(value);
    }
  }
  return result;
}

export function isSensitiveElement(element: Element): boolean {
  const tag = element.tagName.toLowerCase();
  if (tag === 'input') {
    const type = (element.getAttribute('type') ?? 'text').toLowerCase();
    return ['password', 'hidden', 'file'].includes(type);
  }
  if (tag === 'textarea' || tag === 'select') return true;
  return element.closest('form') !== null && tag === 'input';
}

export function getSafeTextSnippet(element: Element, maxLength = 200): string {
  if (isSensitiveElement(element)) return '';
  const clone = element.cloneNode(true) as Element;
  clone.querySelectorAll('input, textarea, select, script, style').forEach((el) => el.remove());
  const text = (clone.textContent ?? '').replace(/\s+/g, ' ').trim();
  return redactText(text.slice(0, maxLength));
}

import { redactUrl } from './privacy-redactor.js';

export function normalizeUrl(url: string, base?: string): string | null {
  if (!url || url.startsWith('javascript:') || url.startsWith('data:') || url.startsWith('blob:')) {
    return null;
  }
  try {
    const resolved = new URL(url, base ?? (typeof window !== 'undefined' ? window.location.href : undefined));
    if (!['http:', 'https:'].includes(resolved.protocol)) return null;
    return redactUrl(resolved.href);
  } catch {
    return null;
  }
}

export function normalizeUrlList(urls: Iterable<string>, base?: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const url of urls) {
    const normalized = normalizeUrl(url, base);
    if (normalized && !seen.has(normalized)) {
      seen.add(normalized);
      result.push(normalized);
    }
  }
  return result;
}

export function getPageBaseUrl(): string {
  if (typeof window !== 'undefined' && window.location?.href) {
    return window.location.href;
  }
  return 'about:blank';
}

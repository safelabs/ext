import type { ResourceEntry } from './report-models.js';
import { normalizeUrl, normalizeUrlList } from './url-normalizer.js';

const RESOURCE_ATTRS = ['src', 'href', 'poster', 'data-src', 'data-href', 'data-url', 'action', 'cite'];

export function extractResourceUrlsFromElement(element: Element, base?: string): string[] {
  const urls: string[] = [];
  const baseUrl = base ?? (typeof window !== 'undefined' ? window.location.href : undefined);

  for (const attr of RESOURCE_ATTRS) {
    const value = element.getAttribute(attr);
    if (value) urls.push(value);
  }

  if (element instanceof HTMLImageElement && element.currentSrc) {
    urls.push(element.currentSrc);
  }
  if (element instanceof HTMLVideoElement || element instanceof HTMLAudioElement) {
    if (element.currentSrc) urls.push(element.currentSrc);
    element.querySelectorAll('source').forEach((source) => {
      if (source.src) urls.push(source.src);
    });
  }
  if (element instanceof HTMLScriptElement && element.src) {
    urls.push(element.src);
  }
  if (element instanceof HTMLLinkElement && element.href) {
    urls.push(element.href);
  }
  if (element instanceof HTMLIFrameElement && element.src) {
    urls.push(element.src);
  }
  if (element instanceof SVGImageElement) {
    const href = element.href?.baseVal;
    if (href) urls.push(href);
  }

  element.querySelectorAll('img[src], video[src], audio[src], source[src], script[src], link[href], iframe[src]').forEach((child) => {
    for (const attr of ['src', 'href'] as const) {
      const value = child.getAttribute(attr);
      if (value) urls.push(value);
    }
  });

  return normalizeUrlList(urls, baseUrl);
}

export function collectPerformanceResources(filterUrls?: string[]): ResourceEntry[] {
  if (typeof performance === 'undefined' || !performance.getEntriesByType) {
    return [];
  }

  const entries = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
  const filterSet = filterUrls ? new Set(filterUrls.map((u) => normalizeUrl(u)).filter(Boolean)) : null;

  return entries
    .map((entry) => {
      const name = normalizeUrl(entry.name) ?? entry.name;
      if (filterSet && !filterSet.has(name)) return null;
      return {
        name,
        initiatorType: entry.initiatorType ?? 'other',
        transferSize: entry.transferSize ?? 0,
        duration: Math.round(entry.duration ?? 0),
      } satisfies ResourceEntry;
    })
    .filter((e): e is ResourceEntry => e !== null)
    .slice(0, 50);
}

export function mapRelatedResources(element: Element, base?: string): ResourceEntry[] {
  const urls = extractResourceUrlsFromElement(element, base);
  const perf = collectPerformanceResources(urls.length > 0 ? urls : undefined);
  if (perf.length > 0) return perf;

  return urls.map((name) => ({
    name,
    initiatorType: 'dom',
    transferSize: 0,
    duration: 0,
  }));
}

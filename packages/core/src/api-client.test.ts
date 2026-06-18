import { describe, expect, it, vi, beforeEach } from 'vitest';
import { ApiClient, computeBackoffDelay } from '../src/api-client.js';
import type { ReportPayload } from '../src/report-models.js';

function makePayload(): ReportPayload {
  return {
    reportId: 'abcd1234efgh5678',
    reportType: 'page',
    page: { url: 'https://example.com', title: 'Example', referrer: '' },
    resources: [],
    screenshot: { included: false, type: 'viewport' },
    client: { extensionVersion: '1.0.0', browser: 'Chrome', platform: 'Win32' },
    createdAt: new Date().toISOString(),
  };
}

describe('ApiClient', () => {
  let storage: Map<string, unknown>;
  let fetchFn: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    storage = new Map();
    fetchFn = vi.fn();
  });

  function createClient() {
    return new ApiClient({
      baseUrl: 'http://localhost:3847',
      storage: {
        get: async (key) => storage.get(key) as never,
        set: async (key, value) => { storage.set(key, value); },
        remove: async (key) => { storage.delete(key); },
      },
      fetchFn: fetchFn as unknown as typeof fetch,
      maxRetries: 3,
    });
  }

  it('submits successfully', async () => {
    fetchFn.mockResolvedValue({ ok: true, status: 201 });
    const client = createClient();
    const result = await client.submitReport(makePayload());
    expect(result.ok).toBe(true);
  });

  it('queues on network failure', async () => {
    fetchFn.mockRejectedValue(new Error('Network error'));
    const client = createClient();
    const result = await client.submitReport(makePayload());
    expect(result.ok).toBe(false);
    expect(await client.getQueueLength()).toBe(1);
  });

  it('retries queued reports with backoff', async () => {
    fetchFn
      .mockRejectedValueOnce(new Error('fail'))
      .mockResolvedValueOnce({ ok: true, status: 201 });

    const client = createClient();
    await client.submitReport(makePayload());

    const queue = storage.get('safelabs_report_queue') as { nextRetryAt: string }[];
    queue[0].nextRetryAt = new Date(Date.now() - 1000).toISOString();
    storage.set('safelabs_report_queue', queue);

    const result = await client.processQueue();
    expect(result.processed).toBe(1);
    expect(await client.getQueueLength()).toBe(0);
  });
});

describe('computeBackoffDelay', () => {
  it('increases exponentially', () => {
    expect(computeBackoffDelay(0)).toBe(1000);
    expect(computeBackoffDelay(1)).toBe(2000);
    expect(computeBackoffDelay(10)).toBe(60000);
  });
});

import type { QueuedReport, ReportPayload } from './report-models.js';
import { validateReportPayload } from './validation.js';

export interface StorageAdapter {
  get<T>(key: string): Promise<T | undefined>;
  set(key: string, value: unknown): Promise<void>;
  remove(key: string): Promise<void>;
}

export interface ApiClientOptions {
  baseUrl: string;
  storage: StorageAdapter;
  queueKey?: string;
  maxRetries?: number;
  fetchFn?: typeof fetch;
}

const DEFAULT_QUEUE_KEY = 'safelabs_report_queue';
const BASE_DELAY_MS = 1000;
const MAX_DELAY_MS = 60_000;

export class ApiClient {
  private readonly baseUrl: string;
  private readonly storage: StorageAdapter;
  private readonly queueKey: string;
  private readonly maxRetries: number;
  private readonly fetchFn: typeof fetch;

  constructor(options: ApiClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/$/, '');
    this.storage = options.storage;
    this.queueKey = options.queueKey ?? DEFAULT_QUEUE_KEY;
    this.maxRetries = options.maxRetries ?? 5;
    this.fetchFn = options.fetchFn ?? fetch.bind(globalThis);
  }

  async submitReport(payload: ReportPayload): Promise<{ ok: boolean; status: number; error?: string }> {
    const validation = validateReportPayload(payload);
    if (!validation.valid) {
      return { ok: false, status: 400, error: validation.errors.join(', ') };
    }

    try {
      const response = await this.fetchFn(`${this.baseUrl}/v1/reports`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        return { ok: true, status: response.status };
      }

      const errorText = await response.text().catch(() => 'Unknown error');
      await this.enqueue(payload);
      return { ok: false, status: response.status, error: errorText };
    } catch (err) {
      await this.enqueue(payload);
      return {
        ok: false,
        status: 0,
        error: err instanceof Error ? err.message : 'Network error',
      };
    }
  }

  async enqueue(payload: ReportPayload): Promise<void> {
    const queue = await this.getQueue();
    const entry: QueuedReport = {
      payload,
      attempts: 0,
      nextRetryAt: new Date(Date.now() + BASE_DELAY_MS).toISOString(),
    };
    queue.push(entry);
    await this.saveQueue(queue);
  }

  async processQueue(): Promise<{ processed: number; failed: number }> {
    const queue = await this.getQueue();
    if (queue.length === 0) return { processed: 0, failed: 0 };

    const now = Date.now();
    let processed = 0;
    let failed = 0;
    const remaining: QueuedReport[] = [];

    for (const entry of queue) {
      if (Date.parse(entry.nextRetryAt) > now) {
        remaining.push(entry);
        continue;
      }

      try {
        const response = await this.fetchFn(`${this.baseUrl}/v1/reports`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(entry.payload),
        });

        if (response.ok) {
          processed++;
          continue;
        }

        entry.attempts++;
        entry.lastAttemptAt = new Date().toISOString();
        if (entry.attempts >= this.maxRetries) {
          failed++;
          continue;
        }
        const delay = Math.min(BASE_DELAY_MS * 2 ** entry.attempts, MAX_DELAY_MS);
        entry.nextRetryAt = new Date(Date.now() + delay).toISOString();
        remaining.push(entry);
      } catch {
        entry.attempts++;
        entry.lastAttemptAt = new Date().toISOString();
        if (entry.attempts >= this.maxRetries) {
          failed++;
          continue;
        }
        const delay = Math.min(BASE_DELAY_MS * 2 ** entry.attempts, MAX_DELAY_MS);
        entry.nextRetryAt = new Date(Date.now() + delay).toISOString();
        remaining.push(entry);
      }
    }

    await this.saveQueue(remaining);
    return { processed, failed };
  }

  async getQueueLength(): Promise<number> {
    return (await this.getQueue()).length;
  }

  private async getQueue(): Promise<QueuedReport[]> {
    const data = await this.storage.get<QueuedReport[]>(this.queueKey);
    return Array.isArray(data) ? data : [];
  }

  private async saveQueue(queue: QueuedReport[]): Promise<void> {
    await this.storage.set(this.queueKey, queue);
  }
}

export function computeBackoffDelay(attempt: number, baseMs = BASE_DELAY_MS, maxMs = MAX_DELAY_MS): number {
  return Math.min(baseMs * 2 ** attempt, maxMs);
}

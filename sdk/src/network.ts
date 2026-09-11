// Instruments window.fetch to capture HTTP metadata

import type { NetworkEntry } from '@ctrlplus/shared';

type GetSessionId = () => string;

export class NetworkMonitor {
  private entries: NetworkEntry[] = [];
  private instrumented = false;
  private originalFetch: typeof fetch | null = null;
  private getSessionId: GetSessionId;

  constructor(getSessionId: GetSessionId) {
    this.getSessionId = getSessionId;
  }

  instrument(): void {
    if (this.instrumented) return;
    if (typeof window === 'undefined' || typeof window.fetch !== 'function') return;

    this.originalFetch = window.fetch.bind(window);
    const self = this;
    const original = this.originalFetch;

    window.fetch = async function wrappedFetch(
      input: RequestInfo | URL,
      init?: RequestInit
    ): Promise<Response> {
      const method =
        (init?.method ??
          (typeof input === 'string' || input instanceof URL
            ? 'GET'
            : (input as Request).method)) ||
        'GET';

      const url =
        typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;

      const start = Date.now();
      let status: number | null = null;

      try {
        const response = await original(input, init);
        status = response.status;
        return response;
      } catch (err) {
        throw err;
      } finally {
        self.entries.push({
          method: method.toUpperCase(),
          url,
          status,
          duration: Date.now() - start,
          timestamp: start,
          sessionId: self.getSessionId(),
        });
      }
    };

    this.instrumented = true;
  }

  restore(): void {
    if (this.originalFetch && typeof window !== 'undefined') {
      window.fetch = this.originalFetch;
    }
    this.instrumented = false;
  }

  getEntries(): NetworkEntry[] {
    return [...this.entries];
  }

  clear(): void {
    this.entries = [];
  }

  isInstrumented(): boolean {
    return this.instrumented;
  }
}

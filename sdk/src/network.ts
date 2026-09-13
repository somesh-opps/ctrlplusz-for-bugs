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
      let method = 'GET';
      let url = 'unknown';

      try {
        method =
          (init?.method ??
            (typeof input === 'string' || input instanceof URL
              ? 'GET'
              : (input as Request).method)) ||
          'GET';

        url =
          typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      } catch {
        // Fallback safely if inputs are inexplicably weird
      }

      const start = Date.now();
      let status: number | null = null;

      try {
        const response = await original(input, init);
        status = response.status;
        return response;
      } finally {
        try {
          self.entries.push({
            method: method.toUpperCase(),
            url,
            status,
            duration: Date.now() - start,
            timestamp: start,
            sessionId: self.getSessionId(),
          });
        } catch {
          // Never break the application if event recording fails
        }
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

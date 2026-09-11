// API client — sends BugCapsule to POST /api/capsules

import type { BugCapsule } from '@ctrlplus/shared';

export interface ClientConfig {
  endpoint: string;
  apiKey: string;
  debug: boolean;
}

export class ApiClient {
  private config: ClientConfig;

  constructor(config: ClientConfig) {
    this.config = config;
  }

  private log(...args: unknown[]): void {
    if (this.config.debug) {
      console.log('[BugReplay]', ...args);
    }
  }

  private warn(...args: unknown[]): void {
    if (this.config.debug) {
      console.warn('[BugReplay]', ...args);
    }
  }

  async send(capsule: BugCapsule): Promise<void> {
    const url = `${this.config.endpoint.replace(/\/$/, '')}/capsules`;

    this.log('Sending capsule', capsule.id, 'to', url);

    let response: Response;
    try {
      response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': this.config.apiKey,
        },
        body: JSON.stringify(capsule),
      });
    } catch (networkError) {
      this.warn('Failed to send capsule (network error):', networkError);
      return;
    }

    if (!response.ok) {
      this.warn(`Failed to send capsule: HTTP ${response.status} ${response.statusText}`);
      return;
    }

    this.log('Capsule sent successfully', capsule.id);
  }
}

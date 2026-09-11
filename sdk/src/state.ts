// State provider registry

import type { StateProvider } from './types.js';
import { sanitize } from './sanitize.js';

export class StateManager {
  private provider: StateProvider | null = null;

  setProvider(provider: StateProvider): void {
    this.provider = provider;
  }

  capture(): Record<string, unknown> | null {
    if (!this.provider) return null;
    try {
      const raw = this.provider();
      return sanitize(raw) as Record<string, unknown>;
    } catch {
      return { _error: 'State provider threw an error' };
    }
  }
}

// Error and unhandledrejection instrumentation

import type { BugError } from '@ctrlplus/shared';

export type OnError = (error: BugError) => void;

function normalizeError(err: unknown): BugError {
  if (err instanceof Error) {
    return { name: err.name, message: err.message, stack: err.stack };
  }
  if (typeof err === 'string') {
    return { name: 'Error', message: err, stack: undefined };
  }
  return {
    name: 'UnknownError',
    message: String(err),
    stack: undefined,
  };
}

export class ErrorMonitor {
  private onError: OnError;
  private errorHandler: ((e: ErrorEvent) => void) | null = null;
  private rejectionHandler: ((e: PromiseRejectionEvent) => void) | null = null;
  private instrumented = false;

  constructor(onError: OnError) {
    this.onError = onError;
  }

  instrument(): void {
    if (this.instrumented) return;
    if (typeof window === 'undefined') return;

    this.errorHandler = (e: ErrorEvent) => {
      try {
        const bug = normalizeError(e.error ?? e.message);
        this.onError(bug);
      } catch {
        // Never let error instrumentation cause additional errors
      }
    };

    this.rejectionHandler = (e: PromiseRejectionEvent) => {
      try {
        const bug = normalizeError(e.reason);
        this.onError(bug);
      } catch {
        // safe
      }
    };

    window.addEventListener('error', this.errorHandler);
    window.addEventListener('unhandledrejection', this.rejectionHandler);
    this.instrumented = true;
  }

  restore(): void {
    if (!this.instrumented) return;
    if (typeof window === 'undefined') return;
    if (this.errorHandler) {
      window.removeEventListener('error', this.errorHandler);
    }
    if (this.rejectionHandler) {
      window.removeEventListener('unhandledrejection', this.rejectionHandler);
    }
    this.instrumented = false;
  }

  isInstrumented(): boolean {
    return this.instrumented;
  }
}

export { normalizeError };

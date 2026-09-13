// Public entry point for @ctrlplus/bug-replay-sdk

import type { BugCapsule, BugError } from '@ctrlplus/shared';
import { ApiClient } from './client.js';
import { CaptureManager } from './capture.js';
import { ErrorMonitor } from './errors.js';
import { EventRecorder } from './events.js';
import { NetworkMonitor } from './network.js';
import { StateManager } from './state.js';
import { captureEnvironment } from './environment.js';
import { sanitize } from './sanitize.js';
import type { BugReplayConfig, StateProvider } from './types.js';

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function generateSessionId(): string {
  const key = '__bugReplaySessionId__';
  try {
    const existing = sessionStorage.getItem(key);
    if (existing) return existing;
    const id = generateId();
    sessionStorage.setItem(key, id);
    return id;
  } catch {
    return generateId();
  }
}

export class BugReplay {
  private config: Required<BugReplayConfig>;
  private sessionId: string;
  private recorder: EventRecorder;
  private captureManager: CaptureManager;
  private errorMonitor: ErrorMonitor;
  private network: NetworkMonitor;
  private stateManager: StateManager;
  private apiClient: ApiClient;
  private initialized = false;

  constructor(config: BugReplayConfig) {
    this.config = {
      debug: false,
      maxEvents: 100,
      ...config,
    };

    this.sessionId = generateSessionId();
    this.recorder = new EventRecorder(this.sessionId, this.config.maxEvents);
    this.stateManager = new StateManager();
    this.network = new NetworkMonitor(() => this.sessionId);

    this.errorMonitor = new ErrorMonitor((error: BugError) => {
      void this.handleError(error);
    });

    this.captureManager = new CaptureManager(this.recorder);

    this.apiClient = new ApiClient({
      endpoint: this.config.endpoint,
      apiKey: this.config.apiKey,
      debug: this.config.debug,
    });
  }

  /** Initialize the SDK. Safe to call only once — repeated calls are no-ops. */
  init(): void {
    if (this.initialized) return;
    this.initialized = true;

    this.network.instrument();
    this.captureManager.instrument();
    this.errorMonitor.instrument();

    this.recorder.record('init', {
      sessionId: this.sessionId,
      appVersion: this.config.appVersion,
    });

    this.log('Initialized. Session:', this.sessionId);
  }

  /**
   * Record a custom event.
   * Alias: track()
   */
  track(type: string, data: Record<string, unknown> = {}): void {
    this.recorder.record('custom', { eventType: type, ...data });
  }

  /** Alias for track() */
  capture(type: string, data: Record<string, unknown> = {}): void {
    this.track(type, data);
  }

  /** Register a state provider. Called once; captures state at error time. */
  captureState(provider: StateProvider): void {
    this.stateManager.setProvider(provider);
  }

  /**
   * Manually build and send a BugCapsule for an arbitrary error.
   * Useful for caught errors you want to explicitly report.
   */
  async flush(error?: Error): Promise<void> {
    const bugError: BugError = error
      ? { name: error.name, message: error.message, stack: error.stack }
      : { name: 'ManualFlush', message: 'Manual flush triggered', stack: undefined };

    await this.handleError(bugError);
  }

  getSessionId(): string {
    return this.sessionId;
  }

  private async handleError(error: BugError): Promise<void> {
    try {
      let events: ReturnType<typeof this.recorder.getEvents> = [];
      try {
        events = this.recorder.getEvents();
      } catch (e) {
        this.log('Failed to extract events', e);
      }

      let state: ReturnType<typeof this.stateManager.capture> = null;
      try {
        state = this.stateManager.capture();
      } catch (e) {
        this.log('Failed to extract state', e);
      }

      let network: ReturnType<typeof this.network.getEntries> = [];
      try {
        network = this.network.getEntries();
      } catch (e) {
        this.log('Failed to extract network', e);
      }

      const environment = captureEnvironment(this.config.appVersion);

      const capsule: BugCapsule = {
        id: generateId(),
        source: 'production',
        createdAt: Date.now(),
        timestamp: Date.now(),
        sessionId: this.sessionId,
        error: sanitize(error) as BugError,
        events: sanitize(events) as typeof events,
        state,
        network: sanitize(network) as typeof network,
        environment,
        status: 'detected',
      };

      this.log('Capsule captured:', capsule.id);

      await this.apiClient.send(capsule);
    } catch (sdkError) {
      // Absolute safety net — SDK must never crash the host app
      this.warn('Internal SDK error during handleError:', sdkError);
    }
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
}

// Re-export shared types for convenience
export type {
  BugCapsule,
  BugEvent,
  BugSource,
  BugStatus,
  BugError,
  NetworkEntry,
  EnvironmentInfo,
} from '@ctrlplus/shared';
export type { BugReplayConfig, StateProvider } from './types.js';

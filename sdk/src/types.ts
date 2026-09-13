// SDK-internal configuration and options types

export interface BugReplayConfig {
  /** Base API endpoint, e.g. "http://localhost:3000/api" */
  endpoint: string;
  /** API key sent as x-api-key header */
  apiKey: string;
  /** Application version string, e.g. "1.0.0" */
  appVersion: string;
  /** Enable verbose console logging (default: false) */
  debug?: boolean;
  /** Maximum number of events to keep in the buffer (default: 100) */
  maxEvents?: number;
}

export type StateProvider = () => Record<string, unknown>;

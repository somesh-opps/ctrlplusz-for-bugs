// Canonical BugCapsule contract shared between SDK and VS Code extension

import type { BugEvent } from './events.js';

export type BugSource = 'development' | 'production';

export type BugStatus =
  | 'detected'
  | 'investigating'
  | 'fix_proposed'
  | 'fixed'
  | 'verified';

export interface BugError {
  name: string;
  message: string;
  stack?: string;
}

export interface NetworkEntry {
  method: string;
  url: string;
  status: number | null;
  duration: number;
  timestamp: number;
  sessionId: string;
}

export interface EnvironmentInfo {
  userAgent: string;
  platform: string;
  appVersion: string;
  url: string;
  referrer: string;
  screenWidth: number;
  screenHeight: number;
  language: string;
  timezone: string;
}

export interface BugCapsule {
  id: string;
  source: BugSource;
  createdAt: number;
  sessionId: string;
  error: BugError;
  events: BugEvent[];
  state: Record<string, unknown> | null;
  network: NetworkEntry[];
  environment: EnvironmentInfo;
  /** Slot reserved for VS Code extension: file/symbol context from the IDE */
  codeContext?: unknown;
  /** Slot reserved for VS Code extension: git blame/diff context from the IDE */
  gitContext?: unknown;
  /** Slot reserved for VS Code extension: AI-generated analysis */
  ai?: unknown;
  status: BugStatus;
}

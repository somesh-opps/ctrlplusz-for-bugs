// Canonical BugEvent types shared between SDK and VS Code extension

export type BugEventType =
  | 'click'
  | 'navigation'
  | 'error'
  | 'custom'
  | 'state'
  | 'network'
  | 'init';

export interface BugEvent {
  id: string;
  sessionId: string;
  timestamp: number;
  type: BugEventType;
  data: Record<string, unknown>;
}

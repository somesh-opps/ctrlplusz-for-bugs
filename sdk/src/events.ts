// Internal EventRecorder — circular buffer, max 100 events by default

import type { BugEvent, BugEventType } from '@ctrlplus/shared';

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  // Fallback for environments without crypto.randomUUID
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export class EventRecorder {
  private events: BugEvent[] = [];
  private readonly maxSize: number;
  private readonly sessionId: string;

  constructor(sessionId: string, maxSize = 100) {
    this.sessionId = sessionId;
    this.maxSize = maxSize;
  }

  record(type: BugEventType, data: Record<string, unknown> = {}): BugEvent {
    const event: BugEvent = {
      id: generateId(),
      sessionId: this.sessionId,
      timestamp: Date.now(),
      type,
      data,
    };

    this.events.push(event);

    // Drop oldest when buffer is full
    if (this.events.length > this.maxSize) {
      this.events.shift();
    }

    return event;
  }

  getEvents(): BugEvent[] {
    return [...this.events];
  }

  clear(): void {
    this.events = [];
  }

  get length(): number {
    return this.events.length;
  }
}

/**
 * @file events.ts
 * Shared BugEvent contract for Ctrl+Z for Bugs.
 * Defines standard event taxonomy and interface across Development (VS Code) and Production (SDK).
 */

export type BugEventType =
    | 'click'
    | 'navigation'
    | 'error'
    | 'custom'
    | 'state'
    | 'network'
    | 'init'
    | 'terminal_command'
    | 'terminal_output'
    | 'source_context'
    | 'git_state'
    | 'environment'
    | 'ai_analysis'
    | 'user_action'
    | 'console';

/**
 * Standard BugEvent representing a discrete point in the reproduction timeline.
 */
export interface BugEvent<T = Record<string, unknown>> {
    id: string;
    sessionId: string;
    timestamp: number;
    type: BugEventType | string;
    data: T;
}

/**
 * Helper to generate an event ID using crypto.randomUUID with fallback.
 */
export function generateEventId(): string {
    const g = globalThis as unknown as { crypto?: { randomUUID?: () => string } };
    if (g.crypto && typeof g.crypto.randomUUID === 'function') {
        return g.crypto.randomUUID();
    }
    return `evt-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}

/**
 * Helper to create a conformant BugEvent.
 */
export function createBugEvent<T = Record<string, unknown>>(
    type: BugEventType | string,
    data: T,
    sessionId: string,
    id?: string,
    timestamp?: number
): BugEvent<T> {
    return {
        id: id || generateEventId(),
        sessionId,
        timestamp: timestamp ?? Date.now(),
        type,
        data
    };
}

/**
 * @file sessionService.ts
 * Manages the stable local development session ID for the VS Code extension.
 * Does not depend on the production SDK session ID.
 */

import * as crypto from 'crypto';

let currentSessionId: string | undefined;

/**
 * Generates a UUID using crypto.randomUUID() with a timestamp/random fallback
 * matching the SDK's approach.
 */
export function generateUuid(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        try {
            return crypto.randomUUID();
        } catch {
            // Fall back if randomUUID fails for any reason
        }
    }
    const rnd = Math.random().toString(36).substring(2, 10);
    return `dev-${Date.now()}-${rnd}`;
}

/**
 * Returns the stable development session ID for the active VS Code extension session.
 * Reuses the same ID until the extension host restarts or is explicitly reset.
 */
export function getDevelopmentSessionId(): string {
    if (!currentSessionId) {
        currentSessionId = `dev-session-${generateUuid()}`;
    }
    return currentSessionId;
}

/**
 * Resets the active development session ID (primarily for testing).
 */
export function resetDevelopmentSessionId(): void {
    currentSessionId = undefined;
}

/**
 * Generates a unique capsule ID using crypto.randomUUID() with fallback.
 */
export function generateCapsuleId(): string {
    return `capsule-${generateUuid()}`;
}

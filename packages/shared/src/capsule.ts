/**
 * @file capsule.ts
 * Shared BugCapsule contract for Ctrl+Z for Bugs.
 * Single source of truth for both the Development (VS Code) and Production (SDK) environments.
 */

import { BugEvent } from './events';

export type BugSource = 'development' | 'production';
export type CapsuleSource = BugSource;

export type BugStatus = 'detected' | 'investigating' | 'resolved' | 'archived';
export type CapsuleStatus = BugStatus;

export interface BugErrorLocation {
    file: string;
    line: number;
    column?: number;
    functionName?: string;
}

export interface BugError {
    name: string;
    message: string;
    stack?: string;
    file?: string;
    line?: number;
    column?: number;
    locations?: BugErrorLocation[];
    raw?: string;
}

export interface NetworkEntry {
    method: string;
    url: string;
    status?: number;
    duration?: number;
    timestamp?: number;
    sessionId?: string;
    [key: string]: unknown;
}

export interface EnvironmentInfo {
    platform: string;
    userAgent?: string;
    appVersion?: string;
    url?: string;
    referrer?: string;
    screenWidth?: number;
    screenHeight?: number;
    language?: string;
    timezone?: string;
    arch?: string;
    nodeVersion?: string;
    vscodeVersion?: string;
    osRelease?: string;
    workspace?: string;
    [key: string]: unknown;
}

export interface CodeContext {
    file: string;
    line: number;
    column?: number;
    snippet?: string;
    code?: string; // alias for snippet
    language?: string;
    filePath?: string;
    lineNumber?: number;
    symbolName?: string;
    surroundingCode?: string;
}

export interface ExtensionCodeContext extends CodeContext {
    filePath: string;
    lineNumber: number;
    symbolName: string;
    surroundingCode: string;
}

export interface GitContext {
    branch?: string;
    commit?: string;
    commitHash?: string;
    author?: string;
    commitMessage?: string;
    diffHunk?: string;
    dirty?: boolean;
    changedFiles?: string[];
    repository?: string;
}

export interface ExtensionGitContext extends GitContext {
    commitHash: string;
    branch: string;
    author: string;
    commitMessage: string;
    diffHunk: string;
}

export interface ExtensionAiContext {
    summary: string;
    suggestedFix: string;
    confidence: number;
    rootCause?: string;
    explanation?: string;
}

export interface CapsuleAICodeChange {
    originalCode?: string;
    proposedCode?: string;
    filePath?: string;
}

export interface CapsuleAIAnalysis {
    rootCause: string;
    explanation: string;
    suggestedFix: string;
    confidence: 'high' | 'medium' | 'low';
    codeChange?: string | CapsuleAICodeChange;
}

/**
 * BugCapsule — Canonical representation of an issue captured in development or production.
 */
export interface BugCapsule {
    id: string;
    source: BugSource;
    createdAt?: number;
    timestamp: number;
    sessionId: string;
    error: BugError;
    events: BugEvent[];
    state?: Record<string, unknown> | null;
    network?: NetworkEntry[] | Record<string, unknown>[] | null;
    environment: EnvironmentInfo;
    status: BugStatus | string;

    codeContext?: CodeContext | CodeContext[] | null;
    gitContext?: GitContext | null;
    ai?: CapsuleAIAnalysis | null;
    metadata?: Record<string, unknown> | null;

    // Optional compatibility fields for existing inspectors and tooling
    terminal?: {
        name: string;
        command: string;
        output: string;
        exitCode?: number;
    };
    lifecycle?: {
        status: CapsuleStatus | string;
    };
    sourceContext?: CodeContext[];
    git?: GitContext;
    aiAnalysis?: CapsuleAIAnalysis;
}

/**
 * Generate a capsule ID with crypto.randomUUID() with fallback matching the SDK approach.
 */
export function generateCapsuleId(): string {
    const g = globalThis as unknown as { crypto?: { randomUUID?: () => string } };
    if (g.crypto && typeof g.crypto.randomUUID === 'function') {
        return g.crypto.randomUUID();
    }
    return `cap-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}

export type ReplayEventType =
    | 'command'
    | 'terminal-output'
    | 'error'
    | 'source-location'
    | 'git-state'
    | 'environment'
    | 'ai-analysis';

export interface ReplayEvent {
    id: string;
    stepNumber: number;
    timestamp?: number;
    type: ReplayEventType;
    title: string;
    description: string;
    source: string;
    metadata?: Record<string, unknown>;
}

export interface ReplayTimeline {
    capsuleId: string;
    createdAt: number;
    totalSteps: number;
    events: ReplayEvent[];
}

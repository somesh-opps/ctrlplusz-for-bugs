import { BugCapsule } from '../models/bugCapsule';
import { ReplayEvent, ReplayTimeline } from '../models/replayTimeline';

/**
 * Builds an honest chronological ReplayTimeline from a captured BugCapsule.
 * Only includes facts that were actually captured. Never fabricates user actions or app state.
 */
export function buildReplayTimeline(capsule: BugCapsule): ReplayTimeline {
    const rawEvents: Omit<ReplayEvent, 'stepNumber'>[] = [];

    const capsuleTime = capsule.timestamp ?? capsule.createdAt ?? Date.now();

    // Extract terminal command
    const cmdEvent = capsule.events?.find(e => e.type === 'terminal_command');
    const cmdData = cmdEvent?.data as { command?: string; terminalName?: string } | undefined;
    const command = capsule.terminal?.command || cmdData?.command || 'Command execution';
    const terminalName = capsule.terminal?.name || cmdData?.terminalName || 'terminal';

    // 1. Command started
    rawEvents.push({
        id: `${capsule.id}-evt-command`,
        timestamp: cmdEvent?.timestamp ?? capsuleTime - 100,
        type: 'command',
        title: 'Command started',
        description: command,
        source: terminalName,
        metadata: {
            command,
            terminal: terminalName
        }
    });

    // Extract terminal output
    const outEvent = capsule.events?.find(e => e.type === 'terminal_output');
    const outData = outEvent?.data as { output?: string; exitCode?: number; terminalName?: string } | undefined;
    const termOutput = capsule.terminal?.output ?? outData?.output ?? '';
    const exitCode = capsule.terminal?.exitCode ?? outData?.exitCode;

    // 2. Terminal execution / output
    const exitCodeStr = exitCode !== undefined ? ` (exit code ${exitCode})` : '';
    const outputLines = termOutput ? termOutput.trim().split(/\r?\n/) : [];
    const outputSnippet = outputLines.length > 0 ? outputLines.slice(0, 3).join('\n') : 'Not captured';

    rawEvents.push({
        id: `${capsule.id}-evt-terminal`,
        timestamp: outEvent?.timestamp ?? capsuleTime - 50,
        type: 'terminal-output',
        title: 'Terminal execution',
        description: `Command executed with captured terminal output${exitCodeStr}`,
        source: terminalName,
        metadata: {
            exitCode,
            outputSnippet,
            fullOutput: termOutput || 'Not captured'
        }
    });

    // 3. Error detected
    rawEvents.push({
        id: `${capsule.id}-evt-error`,
        timestamp: capsule.timestamp,
        type: 'error',
        title: 'Error detected',
        description: `${capsule.error.name}: ${capsule.error.message}`,
        source: 'terminal-watcher',
        metadata: {
            name: capsule.error.name,
            message: capsule.error.message,
            stack: capsule.error.stack
        }
    });

    // 4. Failure location
    const primaryLoc =
        capsule.error.locations && capsule.error.locations.length > 0
            ? capsule.error.locations[0]
            : (capsule.error.file ? { file: capsule.error.file, line: capsule.error.line ?? 1, column: capsule.error.column } : undefined);

    const codeContextList = Array.isArray(capsule.codeContext)
        ? capsule.codeContext
        : (capsule.codeContext ? [capsule.codeContext] : (capsule.sourceContext || []));

    const matchingSource = primaryLoc
        ? codeContextList.find(sc => sc.file === primaryLoc.file)
        : codeContextList[0];

    if (primaryLoc && primaryLoc.file) {
        const colStr = primaryLoc.column ? `:${primaryLoc.column}` : '';
        rawEvents.push({
            id: `${capsule.id}-evt-location`,
            timestamp: capsule.timestamp,
            type: 'source-location',
            title: 'Failure location',
            description: `${primaryLoc.file}:${primaryLoc.line}${colStr}`,
            source: 'error-parser',
            metadata: {
                file: primaryLoc.file,
                line: primaryLoc.line,
                column: primaryLoc.column,
                sourceSnippet: matchingSource ? (matchingSource.snippet || matchingSource.code || 'Not captured') : 'Not captured'
            }
        });
    }

    // 5. Git state (if captured)
    const git = capsule.gitContext || capsule.git;
    if (git && (git.branch || git.commit || git.dirty !== undefined)) {
        const branchStr = git.branch ? `branch ${git.branch}` : 'detached HEAD';
        const commitStr = git.commit ? `@${git.commit.substring(0, 7)}` : '';
        const dirtyStr = git.dirty ? ' (DIRTY)' : ' (CLEAN)';
        rawEvents.push({
            id: `${capsule.id}-evt-git`,
            timestamp: capsule.timestamp,
            type: 'git-state',
            title: 'Git context',
            description: `${branchStr}${commitStr}${dirtyStr}`,
            source: 'git-collector',
            metadata: {
                branch: git.branch || 'Not captured',
                commit: git.commit || 'Not captured',
                dirty: git.dirty,
                changedFiles: git.changedFiles || []
            }
        });
    }

    // 6. Environment (if captured)
    if (capsule.environment) {
        rawEvents.push({
            id: `${capsule.id}-evt-env`,
            timestamp: capsule.timestamp,
            type: 'environment',
            title: 'Environment context',
            description: `${capsule.environment.platform} (${capsule.environment.arch || 'unknown'}) | VS Code ${capsule.environment.vscodeVersion || 'unknown'}`,
            source: 'environment-collector',
            metadata: {
                platform: capsule.environment.platform,
                arch: capsule.environment.arch,
                vscodeVersion: capsule.environment.vscodeVersion,
                workspace: capsule.environment.workspace || 'Not captured'
            }
        });
    }

    // 7. AI analysis (if completed)
    const ai = capsule.ai || capsule.aiAnalysis;
    if (ai) {
        const codeChangeStr = typeof ai.codeChange === 'string'
            ? ai.codeChange
            : (ai.codeChange?.proposedCode || 'None');

        rawEvents.push({
            id: `${capsule.id}-evt-ai`,
            timestamp: capsule.timestamp,
            type: 'ai-analysis',
            title: 'AI analysis',
            description: `Root cause: ${ai.rootCause}`,
            source: 'ctrlplusz-ai',
            metadata: {
                confidence: ai.confidence,
                rootCause: ai.rootCause,
                explanation: ai.explanation,
                suggestedFix: ai.suggestedFix,
                codeChange: codeChangeStr
            }
        });
    }

    // Assign sequential step numbers 1..N
    const events: ReplayEvent[] = rawEvents.map((evt, idx) => ({
        ...evt,
        stepNumber: idx + 1
    }));

    return {
        capsuleId: capsule.id,
        createdAt: capsuleTime,
        totalSteps: events.length,
        events
    };
}

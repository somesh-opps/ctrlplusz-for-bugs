import * as vscode from 'vscode';
import {
    BugCapsule,
    BugError,
    BugEvent,
    EnvironmentInfo
} from '../models/bugCapsule';
import { ParsedTerminalError } from '../terminal/errorParser';
import { getGitContext } from './gitCollector';
import { getSourceContext } from './sourceCollector';
import {
    generateCapsuleId,
    getDevelopmentSessionId
} from '../session/sessionService';
import { generateEventId } from '@ctrlplus/shared';

export interface TerminalExecutionDetails {
    terminalName: string;
    command: string;
    output: string;
    exitCode?: number;
}

export function createBugCapsule(
    terminalDetails: TerminalExecutionDetails,
    parsedError?: ParsedTerminalError,
    workspaceRoot?: string
): BugCapsule {
    const timestamp = Date.now();
    const sessionId = getDevelopmentSessionId();
    const id = generateCapsuleId();

    const effectiveWorkspace =
        workspaceRoot ?? vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;

    const errorLocations = parsedError ? parsedError.locations : [];
    const primaryLocation = errorLocations.length > 0 ? errorLocations[0] : undefined;

    const error: BugError = parsedError
        ? {
            name: parsedError.name,
            message: parsedError.message,
            stack: parsedError.stack,
            file: primaryLocation?.file,
            line: primaryLocation?.line,
            column: primaryLocation?.column,
            locations: parsedError.locations,
            raw: terminalDetails.output
        }
        : {
            name: 'Error',
            message:
                terminalDetails.output
                    .split(/\r?\n/)
                    .map(l => l.trim())
                    .find(l => l.length > 0) ?? 'Unknown terminal error',
            stack: terminalDetails.output,
            locations: [],
            raw: terminalDetails.output
        };

    const sourceContextList = getSourceContext(errorLocations, effectiveWorkspace);
    const gitContext = getGitContext(effectiveWorkspace);

    const environment: EnvironmentInfo = {
        platform: process.platform,
        userAgent: `VSCode/${vscode.version} (${process.platform}; ${process.arch})`,
        appVersion: vscode.version,
        url: '',
        referrer: '',
        screenWidth: 0,
        screenHeight: 0,
        language: vscode.env.language || 'en',
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
        arch: process.arch,
        nodeVersion: process.version,
        vscodeVersion: vscode.version,
        ...(effectiveWorkspace ? { workspace: effectiveWorkspace } : {})
    };

    // Construct conformant shared BugEvents
    const events: BugEvent[] = [];

    // 1. Terminal command event
    events.push({
        id: generateEventId(),
        sessionId,
        timestamp: timestamp - 100,
        type: 'terminal_command',
        data: {
            command: terminalDetails.command,
            terminalName: terminalDetails.terminalName
        }
    });

    // 2. Terminal output event
    events.push({
        id: generateEventId(),
        sessionId,
        timestamp: timestamp - 50,
        type: 'terminal_output',
        data: {
            output: terminalDetails.output,
            exitCode: terminalDetails.exitCode,
            terminalName: terminalDetails.terminalName
        }
    });

    // 3. Error event
    events.push({
        id: generateEventId(),
        sessionId,
        timestamp,
        type: 'error',
        data: {
            name: error.name,
            message: error.message,
            stack: error.stack,
            locations: error.locations
        }
    });

    return {
        id,
        source: 'development',
        createdAt: timestamp,
        timestamp,
        sessionId,
        error,
        events,
        state: null,
        network: null,
        environment,
        status: 'investigating',
        codeContext: sourceContextList,
        gitContext,
        ai: null,

        // Backwards compatibility properties for existing UI / inspectors
        terminal: {
            name: terminalDetails.terminalName,
            command: terminalDetails.command,
            output: terminalDetails.output,
            exitCode: terminalDetails.exitCode
        },
        lifecycle: {
            status: 'investigating'
        },
        sourceContext: sourceContextList,
        git: gitContext,
        aiAnalysis: undefined
    };
}

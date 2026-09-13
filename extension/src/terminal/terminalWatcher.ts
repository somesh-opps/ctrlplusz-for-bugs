import * as vscode from 'vscode';
import { fusionixClient } from '../api/fusionixClient';
import { analyzeBugCapsule } from '../capsule/bugAnalysisAction';
import { createBugCapsule } from '../capsule/bugCapsuleService';
import { bugCapsuleStore } from '../capsule/bugCapsuleStore';
import { displayBugCapsule } from '../capsule/capsuleViewer';
import { openErrorLocation } from '../capsule/locationNavigator';
import { resolveLocationUri } from '../capsule/sourceCollector';
import { BugCapsule } from '../models/bugCapsule';
import { BugReplayPanel } from '../ui/bugReplayPanel';
import { ReplayWebviewPanel } from '../ui/replayWebview';
import { containsError } from './errorDetector';
import { parseTerminalError } from './errorParser';

export interface TerminalError {
    terminalName: string;
    command: string;
    output: string;
    exitCode?: number;
    timestamp: number;
}

export class TerminalWatcher {
    private disposables: vscode.Disposable[] = [];
    private monitoring = false;
    private exitCodes = new WeakMap<vscode.TerminalShellExecution, number | undefined>();
    private latestExecutionCapsule: {
        execution: vscode.TerminalShellExecution;
        capsule: BugCapsule;
    } | undefined;
    private outputChannel?: vscode.OutputChannel;

    constructor(outputChannel?: vscode.OutputChannel) {
        this.outputChannel = outputChannel;
    }

    private log(message: string) {
        console.log(message);
        this.outputChannel?.appendLine(message);
    }

    start() {
        if (this.monitoring) {
            return;
        }

        if (
            typeof vscode.window.onDidStartTerminalShellExecution !== 'function' ||
            typeof vscode.window.onDidEndTerminalShellExecution !== 'function'
        ) {
            this.log('[Ctrl+Z for Bugs] Terminal Shell Integration is unavailable in this VS Code version.');
            vscode.window.showWarningMessage(
                'Ctrl+Z for Bugs: Terminal Shell Integration is unavailable in this VS Code version.'
            );
            return;
        }

        this.monitoring = true;

        const startDisposable =
            vscode.window.onDidStartTerminalShellExecution(async event => {
                if (!this.monitoring) {
                    return;
                }

                const execution = event.execution;

                this.log(
                    `[Ctrl+Z for Bugs] Command started: ${execution.commandLine.value}`
                );

                try {
                    const output = execution.read();

                    let terminalOutput = '';

                    for await (const chunk of output) {
                        terminalOutput += chunk;

                        this.log(
                            `[Ctrl+Z for Bugs terminal] ${chunk}`
                        );
                    }

                    this.log(
                        `[Ctrl+Z for Bugs] Command output captured.`
                    );

                    const exitCode = this.exitCodes.get(execution);

                    this.processOutput(
                        event.terminal,
                        execution,
                        terminalOutput,
                        exitCode
                    );

                } catch (error) {
                    console.error(
                        '[Ctrl+Z for Bugs] Failed to read terminal output:',
                        error
                    );
                }
            });

        const endDisposable =
            vscode.window.onDidEndTerminalShellExecution(event => {
                if (!this.monitoring) {
                    return;
                }

                this.exitCodes.set(event.execution, event.exitCode);

                if (
                    this.latestExecutionCapsule &&
                    this.latestExecutionCapsule.execution === event.execution
                ) {
                    if (this.latestExecutionCapsule.capsule.terminal) {
                        this.latestExecutionCapsule.capsule.terminal.exitCode = event.exitCode;
                    }
                    const outEvt = this.latestExecutionCapsule.capsule.events?.find(e => e.type === 'terminal_output');
                    if (outEvt && outEvt.data) {
                        (outEvt.data as { exitCode?: number }).exitCode = event.exitCode;
                    }
                    fusionixClient.sendCapsule(this.latestExecutionCapsule.capsule).catch(() => {});
                }

                this.log(
                    `[Ctrl+Z for Bugs] Command finished with exit code: ${event.exitCode}`
                );
            });

        this.disposables.push(
            startDisposable,
            endDisposable
        );

        this.log('[Ctrl+Z for Bugs] Terminal monitoring started.');
    }

    stop() {
        this.monitoring = false;

        for (const disposable of this.disposables) {
            disposable.dispose();
        }

        this.disposables = [];

        this.log('[Ctrl+Z for Bugs] Terminal monitoring stopped.');
    }

    private processOutput(
        terminal: vscode.Terminal,
        execution: vscode.TerminalShellExecution,
        output: string,
        exitCode?: number
    ) {
        const cleanOutput = this.stripAnsi(output);

        if (!containsError(cleanOutput)) {
            return;
        }

        this.log('[Ctrl+Z for Bugs] ERROR DETECTED');

        const parsedError = parseTerminalError(cleanOutput);

        const capsule = createBugCapsule(
            {
                terminalName: terminal.name,
                command: execution.commandLine.value,
                output: cleanOutput,
                exitCode
            },
            parsedError
        );

        bugCapsuleStore.setLatest(capsule);
        this.latestExecutionCapsule = { execution, capsule };

        this.log(`[Ctrl+Z for Bugs] Bug Capsule created and stored locally: ${capsule.id}`);

        // Send to backend asynchronously and optionally discover dev <-> prod correlations
        fusionixClient.sendCapsule(capsule).then(async result => {
            if (result.success) {
                this.log(`[Ctrl+Z for Bugs] Successfully sent capsule ${capsule.id} to backend.`);
                try {
                    const corrRes = await fusionixClient.getCorrelations(capsule.id);
                    const prodMatches = corrRes.correlations.filter(c => c.source === 'production' && c.score >= 60);
                    if (prodMatches.length > 0) {
                        const top = prodMatches[0];
                        this.log(`[Ctrl+Z for Bugs] Production match found: ${top.capsuleId} (${top.confidence.toUpperCase()} - ${top.score}%)`);
                        vscode.window.showInformationMessage(
                            `🔗 Ctrl+Z for Bugs: Production Match Found (${top.confidence.toUpperCase()} — ${top.score}%) for this error`,
                            'View Production Match'
                        ).then(choice => {
                            if (choice === 'View Production Match') {
                                if (top.capsule) {
                                    displayBugCapsule(top.capsule, this.outputChannel, [top]);
                                } else {
                                    displayBugCapsule(capsule, this.outputChannel, prodMatches);
                                }
                            }
                        });
                    }
                } catch {
                    // Silently ignore correlation lookup error to keep local workflow smooth
                }
            } else {
                this.log(`[Ctrl+Z for Bugs] Could not send capsule to backend: ${result.error}`);
            }
        }).catch(err => {
            console.error('[Ctrl+Z for Bugs] Unexpected error sending capsule to backend:', err);
        });

        const analyzeActionText = capsule.aiAnalysis ? 'View AI Analysis' : '🤖 Analyze Bug';
        const actions: string[] = ['Bug Replay Panel', '▶ Replay Bug', analyzeActionText, 'View Bug Capsule'];

        const firstLocation = (capsule.error.locations && capsule.error.locations.length > 0)
            ? capsule.error.locations[0]
            : (capsule.error.file ? { file: capsule.error.file, line: capsule.error.line ?? 1, column: capsule.error.column } : undefined);
        if (firstLocation && firstLocation.file) {
            actions.push('Open Error Location');
        }

        const notificationTitle = capsule.error?.name
            ? `🔴 Ctrl+Z for Bugs: ${capsule.error.name} detected`
            : '🔴 Ctrl+Z for Bugs: Bug detected';

        vscode.window
            .showErrorMessage(notificationTitle, ...actions)
            .then(async action => {
                if (action === 'Bug Replay Panel') {
                    BugReplayPanel.render(capsule);
                } else if (action === '▶ Replay Bug') {
                    ReplayWebviewPanel.render(capsule);
                } else if (action === '🤖 Analyze Bug' || action === 'View AI Analysis') {
                    await analyzeBugCapsule(capsule);
                } else if (action === 'View Bug Capsule') {
                    displayBugCapsule(capsule, this.outputChannel);
                } else if (action === 'Open Error Location' && firstLocation) {
                    await openErrorLocation(firstLocation);
                }
            });
    }

    private stripAnsi(value: string): string {
        return value.replace(
            /\u001B(?:[@-_][0-?]*[ -/]*[@-~]|\[[0-?]*[ -/]*[@-~])/g,
            ''
        );
    }

    getLastError(): TerminalError | undefined {
        const capsule = bugCapsuleStore.getLatest();
        if (!capsule) {
            return undefined;
        }

        const cmdEvt = capsule.events?.find(e => e.type === 'terminal_command')?.data as { command?: string; terminalName?: string } | undefined;
        const outEvt = capsule.events?.find(e => e.type === 'terminal_output')?.data as { output?: string; exitCode?: number; terminalName?: string } | undefined;

        return {
            terminalName: capsule.terminal?.name || cmdEvt?.terminalName || outEvt?.terminalName || 'terminal',
            command: capsule.terminal?.command || cmdEvt?.command || '',
            output: capsule.terminal?.output || outEvt?.output || '',
            exitCode: capsule.terminal?.exitCode ?? outEvt?.exitCode,
            timestamp: capsule.timestamp ?? capsule.createdAt ?? Date.now()
        };
    }

    getLastCapsule(): BugCapsule | undefined {
        return bugCapsuleStore.getLatest();
    }

    isMonitoring(): boolean {
        return this.monitoring;
    }
}
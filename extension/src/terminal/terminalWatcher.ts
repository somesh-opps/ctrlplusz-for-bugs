import * as vscode from 'vscode';
import { ctrlplusClient } from '../api/ctrlplusClient';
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

export interface MonitoredTerminalState {
    terminal: vscode.Terminal;
    name: string;
    hasShellIntegration: boolean;
    lastCommand?: string;
    lastExitCode?: number;
}

export class TerminalWatcher {
    private disposables: vscode.Disposable[] = [];
    private monitoring = false;
    private monitoredTerminals = new Map<vscode.Terminal, MonitoredTerminalState>();
    private exitCodes = new WeakMap<vscode.TerminalShellExecution, number | undefined>();
    private latestExecutionCapsule: {
        execution: vscode.TerminalShellExecution;
        capsule: BugCapsule;
    } | undefined;
    private outputChannel?: vscode.OutputChannel;

    constructor(outputChannel?: vscode.OutputChannel) {
        this.outputChannel = outputChannel || vscode.window.createOutputChannel('Ctrl+Z for Bugs');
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

        // Workspace-wide: Discover and register all existing terminals
        const existingTerminals = vscode.window.terminals || [];
        this.log(`[Ctrl+Z for Bugs] Discovering existing terminals (${existingTerminals.length} found)...`);
        for (const terminal of existingTerminals) {
            const hasShell = Boolean((terminal as any).shellIntegration);
            this.monitoredTerminals.set(terminal, {
                terminal,
                name: terminal.name,
                hasShellIntegration: hasShell
            });
            this.log(`[Ctrl+Z for Bugs] Monitoring terminal: "${terminal.name}" (Shell integration: ${hasShell ? 'Active' : 'Pending'})`);
        }

        // Auto-monitor newly opened terminals
        const openTerminalDisposable = vscode.window.onDidOpenTerminal(terminal => {
            if (!this.monitoring) {
                return;
            }
            const hasShell = Boolean((terminal as any).shellIntegration);
            this.monitoredTerminals.set(terminal, {
                terminal,
                name: terminal.name,
                hasShellIntegration: hasShell
            });
            this.log(`[Ctrl+Z for Bugs] Terminal opened: "${terminal.name}". Tracking across workspace (Shell integration: ${hasShell ? 'Active' : 'Pending'}).`);
        });

        // Clean up state when a monitored terminal closes
        const closeTerminalDisposable = vscode.window.onDidCloseTerminal(terminal => {
            const state = this.monitoredTerminals.get(terminal);
            const terminalName = state ? state.name : terminal.name;
            this.monitoredTerminals.delete(terminal);
            if (this.monitoring) {
                this.log(`[Ctrl+Z for Bugs] Terminal closed: "${terminalName}". Cleaned up monitoring state.`);
            }
        });

        // Track shell integration activation changes if available
        let shellIntegrationChangeDisposable: vscode.Disposable | undefined;
        if (typeof (vscode.window as any).onDidChangeTerminalShellIntegration === 'function') {
            shellIntegrationChangeDisposable = (vscode.window as any).onDidChangeTerminalShellIntegration((event: any) => {
                if (!this.monitoring) {
                    return;
                }
                const term = event.terminal as vscode.Terminal;
                let state = this.monitoredTerminals.get(term);
                if (!state) {
                    state = {
                        terminal: term,
                        name: term.name,
                        hasShellIntegration: true
                    };
                    this.monitoredTerminals.set(term, state);
                } else {
                    state.hasShellIntegration = true;
                }
                this.log(`[Ctrl+Z for Bugs] Shell integration activated for terminal: "${term.name}".`);
            });
        }

        const startDisposable =
            vscode.window.onDidStartTerminalShellExecution(async event => {
                if (!this.monitoring) {
                    return;
                }

                const execution = event.execution;
                const terminal = event.terminal;

                // Update per-terminal monitoring state
                let state = this.monitoredTerminals.get(terminal);
                if (!state) {
                    state = {
                        terminal,
                        name: terminal.name,
                        hasShellIntegration: true
                    };
                    this.monitoredTerminals.set(terminal, state);
                }
                state.hasShellIntegration = true;
                state.lastCommand = execution.commandLine.value;

                this.log(
                    `[Ctrl+Z for Bugs] Command started in "${terminal.name}": ${execution.commandLine.value}`
                );

                try {
                    const output = execution.read();

                    let terminalOutput = '';
                    let debounceTimer: NodeJS.Timeout | undefined;
                    let lastProcessedFingerprint = '';

                    const checkStreamingError = () => {
                        const clean = this.stripAnsi(terminalOutput);
                        if (containsError(clean)) {
                            const parsed = parseTerminalError(clean);
                            if (parsed) {
                                const fingerprint = `${parsed.name}:${parsed.message}`;
                                if (fingerprint !== lastProcessedFingerprint) {
                                    lastProcessedFingerprint = fingerprint;
                                    this.processOutput(
                                        event.terminal,
                                        execution,
                                        clean,
                                        undefined
                                    );
                                }
                            }
                        }
                    };

                    for await (const chunk of output) {
                        terminalOutput += chunk;

                        this.log(
                            `[Ctrl+Z for Bugs terminal] ${chunk}`
                        );

                        // If chunk or current buffer contains error markers, debounce check to capture multi-line stack trace
                        if (containsError(this.stripAnsi(chunk)) || containsError(this.stripAnsi(terminalOutput))) {
                            if (debounceTimer) {
                                clearTimeout(debounceTimer);
                            }
                            debounceTimer = setTimeout(() => {
                                checkStreamingError();
                            }, 150);
                        }
                    }

                    if (debounceTimer) {
                        clearTimeout(debounceTimer);
                    }

                    this.log(
                        `[Ctrl+Z for Bugs] Command output captured for "${terminal.name}".`
                    );

                    const exitCode = this.exitCodes.get(execution);
                    const finalClean = this.stripAnsi(terminalOutput);

                    if (containsError(finalClean)) {
                        const parsed = parseTerminalError(finalClean);
                        const fingerprint = parsed ? `${parsed.name}:${parsed.message}` : '';
                        if (fingerprint !== lastProcessedFingerprint) {
                            this.processOutput(
                                event.terminal,
                                execution,
                                terminalOutput,
                                exitCode
                            );
                        }
                    }

                } catch (error) {
                    console.error(
                        `[Ctrl+Z for Bugs] Failed to read terminal output for "${terminal.name}":`,
                        error
                    );
                }
            });

        const endDisposable =
            vscode.window.onDidEndTerminalShellExecution(event => {
                if (!this.monitoring) {
                    return;
                }

                const execution = event.execution;
                const terminal = event.terminal;

                this.exitCodes.set(execution, event.exitCode);

                const state = this.monitoredTerminals.get(terminal);
                if (state) {
                    state.lastExitCode = event.exitCode;
                }

                if (
                    this.latestExecutionCapsule &&
                    this.latestExecutionCapsule.execution === execution
                ) {
                    if (this.latestExecutionCapsule.capsule.terminal) {
                        this.latestExecutionCapsule.capsule.terminal.exitCode = event.exitCode;
                    }
                    const outEvt = this.latestExecutionCapsule.capsule.events?.find(e => e.type === 'terminal_output');
                    if (outEvt && outEvt.data) {
                        (outEvt.data as { exitCode?: number }).exitCode = event.exitCode;
                    }
                    ctrlplusClient.sendCapsule(this.latestExecutionCapsule.capsule).catch(() => {});
                }

                this.log(
                    `[Ctrl+Z for Bugs] Command completed in "${terminal.name}" with exit code: ${event.exitCode}`
                );
            });

        this.disposables.push(
            openTerminalDisposable,
            closeTerminalDisposable,
            startDisposable,
            endDisposable
        );

        if (shellIntegrationChangeDisposable) {
            this.disposables.push(shellIntegrationChangeDisposable);
        }

        this.log('[Ctrl+Z for Bugs] Workspace-wide terminal monitoring started.');
    }

    stop() {
        this.monitoring = false;

        for (const disposable of this.disposables) {
            disposable.dispose();
        }

        this.disposables = [];
        this.monitoredTerminals.clear();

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

        this.log(`[Ctrl+Z for Bugs] ERROR DETECTED in "${terminal.name}"`);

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
        ctrlplusClient.sendCapsule(capsule).then(async result => {
            if (result.success) {
                this.log(`[Ctrl+Z for Bugs] Successfully sent capsule ${capsule.id} to backend.`);
                try {
                    const corrRes = await ctrlplusClient.getCorrelations(capsule.id);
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

    getMonitoredTerminals(): MonitoredTerminalState[] {
        return Array.from(this.monitoredTerminals.values());
    }

    isMonitoring(): boolean {
        return this.monitoring;
    }
}
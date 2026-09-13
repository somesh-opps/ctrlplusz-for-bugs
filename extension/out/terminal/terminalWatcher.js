"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.TerminalWatcher = void 0;
const vscode = __importStar(require("vscode"));
const ctrlplusClient_1 = require("../api/ctrlplusClient");
const bugAnalysisAction_1 = require("../capsule/bugAnalysisAction");
const bugCapsuleService_1 = require("../capsule/bugCapsuleService");
const bugCapsuleStore_1 = require("../capsule/bugCapsuleStore");
const capsuleViewer_1 = require("../capsule/capsuleViewer");
const locationNavigator_1 = require("../capsule/locationNavigator");
const bugReplayPanel_1 = require("../ui/bugReplayPanel");
const replayWebview_1 = require("../ui/replayWebview");
const errorDetector_1 = require("./errorDetector");
const errorParser_1 = require("./errorParser");
class TerminalWatcher {
    disposables = [];
    monitoring = false;
    monitoredTerminals = new Map();
    exitCodes = new WeakMap();
    latestExecutionCapsule;
    outputChannel;
    constructor(outputChannel) {
        this.outputChannel = outputChannel || vscode.window.createOutputChannel('Ctrl+Z for Bugs');
    }
    log(message) {
        console.log(message);
        this.outputChannel?.appendLine(message);
    }
    start() {
        if (this.monitoring) {
            return;
        }
        if (typeof vscode.window.onDidStartTerminalShellExecution !== 'function' ||
            typeof vscode.window.onDidEndTerminalShellExecution !== 'function') {
            this.log('[Ctrl+Z for Bugs] Terminal Shell Integration is unavailable in this VS Code version.');
            vscode.window.showWarningMessage('Ctrl+Z for Bugs: Terminal Shell Integration is unavailable in this VS Code version.');
            return;
        }
        this.monitoring = true;
        // Workspace-wide: Discover and register all existing terminals
        const existingTerminals = vscode.window.terminals || [];
        this.log(`[Ctrl+Z for Bugs] Discovering existing terminals (${existingTerminals.length} found)...`);
        for (const terminal of existingTerminals) {
            const hasShell = Boolean(terminal.shellIntegration);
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
            const hasShell = Boolean(terminal.shellIntegration);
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
        let shellIntegrationChangeDisposable;
        if (typeof vscode.window.onDidChangeTerminalShellIntegration === 'function') {
            shellIntegrationChangeDisposable = vscode.window.onDidChangeTerminalShellIntegration((event) => {
                if (!this.monitoring) {
                    return;
                }
                const term = event.terminal;
                let state = this.monitoredTerminals.get(term);
                if (!state) {
                    state = {
                        terminal: term,
                        name: term.name,
                        hasShellIntegration: true
                    };
                    this.monitoredTerminals.set(term, state);
                }
                else {
                    state.hasShellIntegration = true;
                }
                this.log(`[Ctrl+Z for Bugs] Shell integration activated for terminal: "${term.name}".`);
            });
        }
        const startDisposable = vscode.window.onDidStartTerminalShellExecution(async (event) => {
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
            this.log(`[Ctrl+Z for Bugs] Command started in "${terminal.name}": ${execution.commandLine.value}`);
            try {
                const output = execution.read();
                let terminalOutput = '';
                for await (const chunk of output) {
                    terminalOutput += chunk;
                    this.log(`[Ctrl+Z for Bugs terminal] ${chunk}`);
                }
                this.log(`[Ctrl+Z for Bugs] Command output captured for "${terminal.name}".`);
                const exitCode = this.exitCodes.get(execution);
                this.processOutput(event.terminal, execution, terminalOutput, exitCode);
            }
            catch (error) {
                console.error(`[Ctrl+Z for Bugs] Failed to read terminal output for "${terminal.name}":`, error);
            }
        });
        const endDisposable = vscode.window.onDidEndTerminalShellExecution(event => {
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
            if (this.latestExecutionCapsule &&
                this.latestExecutionCapsule.execution === execution) {
                if (this.latestExecutionCapsule.capsule.terminal) {
                    this.latestExecutionCapsule.capsule.terminal.exitCode = event.exitCode;
                }
                const outEvt = this.latestExecutionCapsule.capsule.events?.find(e => e.type === 'terminal_output');
                if (outEvt && outEvt.data) {
                    outEvt.data.exitCode = event.exitCode;
                }
                ctrlplusClient_1.ctrlplusClient.sendCapsule(this.latestExecutionCapsule.capsule).catch(() => { });
            }
            this.log(`[Ctrl+Z for Bugs] Command completed in "${terminal.name}" with exit code: ${event.exitCode}`);
        });
        this.disposables.push(openTerminalDisposable, closeTerminalDisposable, startDisposable, endDisposable);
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
    processOutput(terminal, execution, output, exitCode) {
        const cleanOutput = this.stripAnsi(output);
        if (!(0, errorDetector_1.containsError)(cleanOutput)) {
            return;
        }
        this.log(`[Ctrl+Z for Bugs] ERROR DETECTED in "${terminal.name}"`);
        const parsedError = (0, errorParser_1.parseTerminalError)(cleanOutput);
        const capsule = (0, bugCapsuleService_1.createBugCapsule)({
            terminalName: terminal.name,
            command: execution.commandLine.value,
            output: cleanOutput,
            exitCode
        }, parsedError);
        bugCapsuleStore_1.bugCapsuleStore.setLatest(capsule);
        this.latestExecutionCapsule = { execution, capsule };
        this.log(`[Ctrl+Z for Bugs] Bug Capsule created and stored locally: ${capsule.id}`);
        // Send to backend asynchronously and optionally discover dev <-> prod correlations
        ctrlplusClient_1.ctrlplusClient.sendCapsule(capsule).then(async (result) => {
            if (result.success) {
                this.log(`[Ctrl+Z for Bugs] Successfully sent capsule ${capsule.id} to backend.`);
                try {
                    const corrRes = await ctrlplusClient_1.ctrlplusClient.getCorrelations(capsule.id);
                    const prodMatches = corrRes.correlations.filter(c => c.source === 'production' && c.score >= 60);
                    if (prodMatches.length > 0) {
                        const top = prodMatches[0];
                        this.log(`[Ctrl+Z for Bugs] Production match found: ${top.capsuleId} (${top.confidence.toUpperCase()} - ${top.score}%)`);
                        vscode.window.showInformationMessage(`🔗 Ctrl+Z for Bugs: Production Match Found (${top.confidence.toUpperCase()} — ${top.score}%) for this error`, 'View Production Match').then(choice => {
                            if (choice === 'View Production Match') {
                                if (top.capsule) {
                                    (0, capsuleViewer_1.displayBugCapsule)(top.capsule, this.outputChannel, [top]);
                                }
                                else {
                                    (0, capsuleViewer_1.displayBugCapsule)(capsule, this.outputChannel, prodMatches);
                                }
                            }
                        });
                    }
                }
                catch {
                    // Silently ignore correlation lookup error to keep local workflow smooth
                }
            }
            else {
                this.log(`[Ctrl+Z for Bugs] Could not send capsule to backend: ${result.error}`);
            }
        }).catch(err => {
            console.error('[Ctrl+Z for Bugs] Unexpected error sending capsule to backend:', err);
        });
        const analyzeActionText = capsule.aiAnalysis ? 'View AI Analysis' : '🤖 Analyze Bug';
        const actions = ['Bug Replay Panel', '▶ Replay Bug', analyzeActionText, 'View Bug Capsule'];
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
            .then(async (action) => {
            if (action === 'Bug Replay Panel') {
                bugReplayPanel_1.BugReplayPanel.render(capsule);
            }
            else if (action === '▶ Replay Bug') {
                replayWebview_1.ReplayWebviewPanel.render(capsule);
            }
            else if (action === '🤖 Analyze Bug' || action === 'View AI Analysis') {
                await (0, bugAnalysisAction_1.analyzeBugCapsule)(capsule);
            }
            else if (action === 'View Bug Capsule') {
                (0, capsuleViewer_1.displayBugCapsule)(capsule, this.outputChannel);
            }
            else if (action === 'Open Error Location' && firstLocation) {
                await (0, locationNavigator_1.openErrorLocation)(firstLocation);
            }
        });
    }
    stripAnsi(value) {
        return value.replace(/\u001B(?:[@-_][0-?]*[ -/]*[@-~]|\[[0-?]*[ -/]*[@-~])/g, '');
    }
    getLastError() {
        const capsule = bugCapsuleStore_1.bugCapsuleStore.getLatest();
        if (!capsule) {
            return undefined;
        }
        const cmdEvt = capsule.events?.find(e => e.type === 'terminal_command')?.data;
        const outEvt = capsule.events?.find(e => e.type === 'terminal_output')?.data;
        return {
            terminalName: capsule.terminal?.name || cmdEvt?.terminalName || outEvt?.terminalName || 'terminal',
            command: capsule.terminal?.command || cmdEvt?.command || '',
            output: capsule.terminal?.output || outEvt?.output || '',
            exitCode: capsule.terminal?.exitCode ?? outEvt?.exitCode,
            timestamp: capsule.timestamp ?? capsule.createdAt ?? Date.now()
        };
    }
    getLastCapsule() {
        return bugCapsuleStore_1.bugCapsuleStore.getLatest();
    }
    getMonitoredTerminals() {
        return Array.from(this.monitoredTerminals.values());
    }
    isMonitoring() {
        return this.monitoring;
    }
}
exports.TerminalWatcher = TerminalWatcher;
//# sourceMappingURL=terminalWatcher.js.map
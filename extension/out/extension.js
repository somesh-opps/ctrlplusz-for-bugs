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
exports.activate = activate;
exports.deactivate = deactivate;
const vscode = __importStar(require("vscode"));
const ctrlplusClient_1 = require("./api/ctrlplusClient");
const bugAnalysisAction_1 = require("./capsule/bugAnalysisAction");
const bugCapsuleStore_1 = require("./capsule/bugCapsuleStore");
const capsuleViewer_1 = require("./capsule/capsuleViewer");
const locationNavigator_1 = require("./capsule/locationNavigator");
const terminalWatcher_1 = require("./terminal/terminalWatcher");
const bugReplayPanel_1 = require("./ui/bugReplayPanel");
const replayWebview_1 = require("./ui/replayWebview");
let terminalWatcher;
function getTerminalWatcher(outputChannel) {
    if (!terminalWatcher) {
        terminalWatcher = new terminalWatcher_1.TerminalWatcher(outputChannel);
    }
    return terminalWatcher;
}
function activate(context) {
    console.log('[Ctrl+Z for Bugs] Extension activated successfully.');
    const activationOutput = vscode.window.createOutputChannel('Ctrl+Z for Bugs');
    activationOutput.appendLine('[Ctrl+Z for Bugs] Extension activated successfully.');
    const startCommand = vscode.commands.registerCommand('ctrlplusz.startMonitoring', () => {
        getTerminalWatcher(activationOutput).start();
        vscode.window.showInformationMessage('Ctrl+Z for Bugs: Terminal monitoring started.');
    });
    const stopCommand = vscode.commands.registerCommand('ctrlplusz.stopMonitoring', () => {
        terminalWatcher?.stop();
        vscode.window.showInformationMessage('Ctrl+Z for Bugs: Terminal monitoring stopped.');
    });
    const showLastErrorCommand = vscode.commands.registerCommand('ctrlplusz.showLastError', () => {
        const capsule = bugCapsuleStore_1.bugCapsuleStore.getLatest();
        if (!capsule) {
            vscode.window.showInformationMessage('Ctrl+Z for Bugs: No bug capsule available to view.');
            return;
        }
        // Display the structured capsule in Output Channel immediately
        (0, capsuleViewer_1.displayBugCapsule)(capsule, activationOutput);
        const loc = (capsule.error.locations && capsule.error.locations.length > 0)
            ? capsule.error.locations[0]
            : (capsule.error.file ? { file: capsule.error.file, line: capsule.error.line ?? 1, column: capsule.error.column } : undefined);
        const locStr = loc ? ` | ${loc.file}:${loc.line}${loc.column ? `:${loc.column}` : ''}` : '';
        const git = capsule.gitContext || capsule.git;
        const gitStr = git?.branch
            ? ` | git:${git.branch}${git.commit ? `@${git.commit.substring(0, 7)}` : ''}`
            : '';
        const summary = `Ctrl+Z for Bugs Capsule [${capsule.id}] - ${capsule.error.name}: ${capsule.error.message}${locStr}${gitStr}`;
        const actions = ['▶ Replay Bug', '🤖 Analyze Bug', 'View Bug Capsule'];
        if (loc && loc.file) {
            actions.push('Open Error Location');
        }
        vscode.window.showInformationMessage(summary, ...actions).then(async (action) => {
            if (action === '▶ Replay Bug') {
                replayWebview_1.ReplayWebviewPanel.render(capsule);
            }
            else if (action === 'View Bug Capsule') {
                (0, capsuleViewer_1.displayBugCapsule)(capsule, activationOutput);
            }
            else if (action === '🤖 Analyze Bug') {
                await (0, bugAnalysisAction_1.analyzeBugCapsule)(capsule);
            }
            else if (action === 'Open Error Location' && loc) {
                await (0, locationNavigator_1.openErrorLocation)(loc);
            }
        });
    });
    const analyzeLastBugCommand = vscode.commands.registerCommand('ctrlplusz.analyzeLastBug', async () => {
        await (0, bugAnalysisAction_1.analyzeBugCapsule)(undefined, { forceReanalyze: true });
    });
    const syncLastBugCommand = vscode.commands.registerCommand('ctrlplusz.syncLastBug', async () => {
        const capsule = bugCapsuleStore_1.bugCapsuleStore.getLatest();
        if (!capsule) {
            vscode.window.showInformationMessage('Ctrl+Z for Bugs: No bug capsule available to sync.');
            return;
        }
        await vscode.window.withProgress({
            location: vscode.ProgressLocation.Notification,
            title: 'Ctrl+Z for Bugs: Syncing capsule with backend...',
            cancellable: false
        }, async () => {
            const sendRes = await ctrlplusClient_1.ctrlplusClient.sendCapsule(capsule);
            if (!sendRes.success) {
                vscode.window.showErrorMessage(`Ctrl+Z for Bugs: Backend unavailable. ${sendRes.error || ''}`);
                return;
            }
            const remote = await ctrlplusClient_1.ctrlplusClient.getCapsule(capsule.id);
            if (remote) {
                bugCapsuleStore_1.bugCapsuleStore.setLatest(remote);
            }
            vscode.window.showInformationMessage(`Ctrl+Z for Bugs: Bug Capsule [${capsule.id}] synced with backend.`);
        });
    });
    const replayLastBugCommand = vscode.commands.registerCommand('ctrlplusz.replayLastBug', () => {
        const capsule = bugCapsuleStore_1.bugCapsuleStore.getLatest();
        if (!capsule) {
            vscode.window.showInformationMessage('Ctrl+Z for Bugs: No bug capsule available for replay.');
            return;
        }
        replayWebview_1.ReplayWebviewPanel.render(capsule);
    });
    const findCorrelationsCommand = vscode.commands.registerCommand('ctrlplusz.findCorrelations', async () => {
        const capsule = bugCapsuleStore_1.bugCapsuleStore.getLatest();
        if (!capsule) {
            vscode.window.showInformationMessage('Ctrl+Z for Bugs: No bug capsule available to correlate.');
            return;
        }
        await vscode.window.withProgress({
            location: vscode.ProgressLocation.Notification,
            title: 'Ctrl+Z for Bugs: Finding correlated bugs...',
            cancellable: false
        }, async () => {
            const result = await ctrlplusClient_1.ctrlplusClient.getCorrelations(capsule.id);
            if (result.correlations.length === 0) {
                vscode.window.showInformationMessage(`Ctrl+Z for Bugs: No correlated bugs found for [${capsule.id}] (threshold >= 40%).`);
                return;
            }
            (0, capsuleViewer_1.displayBugCapsule)(capsule, activationOutput, result.correlations);
            const top = result.correlations[0];
            const msg = `Ctrl+Z for Bugs: Found ${result.correlations.length} correlated bug(s). Top match: ${top.capsuleId} (${top.confidence.toUpperCase()} - ${top.score}%)`;
            vscode.window.showInformationMessage(msg, 'View Details', 'Replay Last Bug').then(action => {
                if (action === 'View Details') {
                    (0, capsuleViewer_1.displayBugCapsule)(capsule, activationOutput, result.correlations);
                }
                else if (action === 'Replay Last Bug') {
                    replayWebview_1.ReplayWebviewPanel.render(capsule);
                }
            });
        });
    });
    const openBugPanelCommand = vscode.commands.registerCommand('ctrlplusz.openBugPanel', () => {
        const capsule = bugCapsuleStore_1.bugCapsuleStore.getLatest();
        if (!capsule) {
            vscode.window.showInformationMessage('Ctrl+Z for Bugs: No bug capsule available to display in panel.');
            return;
        }
        bugReplayPanel_1.BugReplayPanel.render(capsule);
    });
    context.subscriptions.push(startCommand, stopCommand, showLastErrorCommand, analyzeLastBugCommand, syncLastBugCommand, replayLastBugCommand, findCorrelationsCommand, openBugPanelCommand);
}
function deactivate() {
    terminalWatcher?.stop();
}
//# sourceMappingURL=extension.js.map
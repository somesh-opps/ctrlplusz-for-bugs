import * as vscode from 'vscode';
import { ctrlplusClient } from './api/ctrlplusClient';
import { analyzeBugCapsule } from './capsule/bugAnalysisAction';
import { bugCapsuleStore } from './capsule/bugCapsuleStore';
import { displayBugCapsule } from './capsule/capsuleViewer';
import { openErrorLocation } from './capsule/locationNavigator';
import { TerminalWatcher } from './terminal/terminalWatcher';
import { BugReplayPanel } from './ui/bugReplayPanel';
import { ReplayWebviewPanel } from './ui/replayWebview';

let terminalWatcher: TerminalWatcher;

function getTerminalWatcher(outputChannel: vscode.OutputChannel): TerminalWatcher {
    if (!terminalWatcher) {
        terminalWatcher = new TerminalWatcher(outputChannel);
    }
    return terminalWatcher;
}

export function activate(
    context: vscode.ExtensionContext
) {
    console.log('[Ctrl+Z for Bugs] Extension activated successfully.');

    const activationOutput = vscode.window.createOutputChannel('Ctrl+Z for Bugs');
    activationOutput.appendLine('[Ctrl+Z for Bugs] Extension activated successfully.');

    const startCommand =
        vscode.commands.registerCommand(
            'ctrlplusz.startMonitoring',
            () => {
                getTerminalWatcher(activationOutput).start();

                vscode.window.showInformationMessage(
                    'Ctrl+Z for Bugs: Terminal monitoring started.'
                );
            }
        );

    const stopCommand =
        vscode.commands.registerCommand(
            'ctrlplusz.stopMonitoring',
            () => {
                terminalWatcher?.stop();

                vscode.window.showInformationMessage(
                    'Ctrl+Z for Bugs: Terminal monitoring stopped.'
                );
            }
        );

    const showLastErrorCommand =
        vscode.commands.registerCommand(
            'ctrlplusz.showLastError',
            () => {
                const capsule = bugCapsuleStore.getLatest();

                if (!capsule) {
                    vscode.window.showInformationMessage(
                        'Ctrl+Z for Bugs: No bug capsule available to view.'
                    );
                    return;
                }

                // Display the structured capsule in Output Channel immediately
                displayBugCapsule(capsule, activationOutput);

                const loc = (capsule.error.locations && capsule.error.locations.length > 0)
                    ? capsule.error.locations[0]
                    : (capsule.error.file ? { file: capsule.error.file, line: capsule.error.line ?? 1, column: capsule.error.column } : undefined);
                const locStr = loc ? ` | ${loc.file}:${loc.line}${loc.column ? `:${loc.column}` : ''}` : '';
                const git = capsule.gitContext || capsule.git;
                const gitStr = git?.branch
                    ? ` | git:${git.branch}${git.commit ? `@${git.commit.substring(0, 7)}` : ''}`
                    : '';
                const summary = `Ctrl+Z for Bugs Capsule [${capsule.id}] - ${capsule.error.name}: ${capsule.error.message}${locStr}${gitStr}`;

                const actions: string[] = ['▶ Replay Bug', '🤖 Analyze Bug', 'View Bug Capsule'];
                if (loc && loc.file) {
                    actions.push('Open Error Location');
                }

                vscode.window.showInformationMessage(summary, ...actions).then(async action => {
                    if (action === '▶ Replay Bug') {
                        ReplayWebviewPanel.render(capsule);
                    } else if (action === 'View Bug Capsule') {
                        displayBugCapsule(capsule, activationOutput);
                    } else if (action === '🤖 Analyze Bug') {
                        await analyzeBugCapsule(capsule);
                    } else if (action === 'Open Error Location' && loc) {
                        await openErrorLocation(loc);
                    }
                });
            }
        );

    const analyzeLastBugCommand =
        vscode.commands.registerCommand(
            'ctrlplusz.analyzeLastBug',
            async () => {
                await analyzeBugCapsule(undefined, { forceReanalyze: true });
            }
        );

    const syncLastBugCommand =
        vscode.commands.registerCommand(
            'ctrlplusz.syncLastBug',
            async () => {
                const capsule = bugCapsuleStore.getLatest();
                if (!capsule) {
                    vscode.window.showInformationMessage(
                        'Ctrl+Z for Bugs: No bug capsule available to sync.'
                    );
                    return;
                }

                await vscode.window.withProgress(
                    {
                        location: vscode.ProgressLocation.Notification,
                        title: 'Ctrl+Z for Bugs: Syncing capsule with backend...',
                        cancellable: false
                    },
                    async () => {
                        const sendRes = await ctrlplusClient.sendCapsule(capsule);
                        if (!sendRes.success) {
                            vscode.window.showErrorMessage(
                                `Ctrl+Z for Bugs: Backend unavailable. ${sendRes.error || ''}`
                            );
                            return;
                        }

                        const remote = await ctrlplusClient.getCapsule(capsule.id);
                        if (remote) {
                            bugCapsuleStore.setLatest(remote);
                        }

                        vscode.window.showInformationMessage(
                            `Ctrl+Z for Bugs: Bug Capsule [${capsule.id}] synced with backend.`
                        );
                    }
                );
            }
        );

    const replayLastBugCommand =
        vscode.commands.registerCommand(
            'ctrlplusz.replayLastBug',
            () => {
                const capsule = bugCapsuleStore.getLatest();
                if (!capsule) {
                    vscode.window.showInformationMessage(
                        'Ctrl+Z for Bugs: No bug capsule available for replay.'
                    );
                    return;
                }

                ReplayWebviewPanel.render(capsule);
            }
        );

    const findCorrelationsCommand =
        vscode.commands.registerCommand(
            'ctrlplusz.findCorrelations',
            async () => {
                const capsule = bugCapsuleStore.getLatest();
                if (!capsule) {
                    vscode.window.showInformationMessage(
                        'Ctrl+Z for Bugs: No bug capsule available to correlate.'
                    );
                    return;
                }

                await vscode.window.withProgress(
                    {
                        location: vscode.ProgressLocation.Notification,
                        title: 'Ctrl+Z for Bugs: Finding correlated bugs...',
                        cancellable: false
                    },
                    async () => {
                        const result = await ctrlplusClient.getCorrelations(capsule.id);
                        if (result.correlations.length === 0) {
                            vscode.window.showInformationMessage(
                                `Ctrl+Z for Bugs: No correlated bugs found for [${capsule.id}] (threshold >= 40%).`
                            );
                            return;
                        }

                        displayBugCapsule(capsule, activationOutput, result.correlations);
                        const top = result.correlations[0];
                        const msg = `Ctrl+Z for Bugs: Found ${result.correlations.length} correlated bug(s). Top match: ${top.capsuleId} (${top.confidence.toUpperCase()} - ${top.score}%)`;
                        
                        vscode.window.showInformationMessage(msg, 'View Details', 'Replay Last Bug').then(action => {
                            if (action === 'View Details') {
                                displayBugCapsule(capsule, activationOutput, result.correlations);
                            } else if (action === 'Replay Last Bug') {
                                ReplayWebviewPanel.render(capsule);
                            }
                        });
                    }
                );
            }
        );

    const openBugPanelCommand =
        vscode.commands.registerCommand(
            'ctrlplusz.openBugPanel',
            () => {
                const capsule = bugCapsuleStore.getLatest();
                if (!capsule) {
                    vscode.window.showInformationMessage(
                        'Ctrl+Z for Bugs: No bug capsule available to display in panel.'
                    );
                    return;
                }
                BugReplayPanel.render(capsule);
            }
        );

    context.subscriptions.push(
        startCommand,
        stopCommand,
        showLastErrorCommand,
        analyzeLastBugCommand,
        syncLastBugCommand,
        replayLastBugCommand,
        findCorrelationsCommand,
        openBugPanelCommand
    );
}

export function deactivate() {
    terminalWatcher?.stop();
}
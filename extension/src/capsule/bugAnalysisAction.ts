import * as vscode from 'vscode';
import { fusionixClient } from '../api/fusionixClient';
import { BugCapsule } from '../models/bugCapsule';
import { AnalysisWebviewPanel } from '../ui/analysisWebview';
import { bugCapsuleStore } from './bugCapsuleStore';

export interface AnalyzeBugOptions {
    forceReanalyze?: boolean;
}

export async function analyzeBugCapsule(
    targetCapsule?: BugCapsule,
    options: AnalyzeBugOptions = {}
): Promise<void> {
    const capsule = targetCapsule || bugCapsuleStore.getLatest();
    if (!capsule) {
        vscode.window.showInformationMessage('Ctrl+Z for Bugs: No bug capsule available for analysis.');
        return;
    }

    // If analysis already exists and user did not explicitly request re-analysis, reveal it immediately
    if (capsule.aiAnalysis && !options.forceReanalyze) {
        AnalysisWebviewPanel.render(capsule, capsule.aiAnalysis);
        return;
    }

    const channel = vscode.window.createOutputChannel('Ctrl+Z for Bugs');
    channel.appendLine('');
    channel.appendLine('==================================================');
    channel.appendLine(`🔴 BUG DETECTED: [${capsule.id}]`);
    const cmd = capsule.terminal?.command
        || (capsule.events?.find(e => e.type === 'terminal_command')?.data as { command?: string })?.command
        || 'N/A';
    channel.appendLine(`Command: ${cmd}`);
    channel.appendLine(`Error: ${capsule.error.name} - ${capsule.error.message}`);
    channel.appendLine('🤖 ANALYZING WITH CTRL+Z FOR BUGS AI...');
    channel.appendLine('==================================================');
    channel.show(true);

    await vscode.window.withProgress(
        {
            location: vscode.ProgressLocation.Notification,
            title: 'Ctrl+Z for Bugs: 🤖 Analyzing bug with AI...',
            cancellable: false
        },
        async () => {
            // Ensure capsule is on the backend first
            const sendRes = await fusionixClient.sendCapsule(capsule);
            if (!sendRes.success && (sendRes.error?.includes('ECONNREFUSED') || sendRes.error?.includes('Failed to connect'))) {
                channel.appendLine(`[Ctrl+Z for Bugs Error]: Backend unavailable.`);
                vscode.window.showErrorMessage('Ctrl+Z for Bugs: Backend unavailable.');
                return;
            }

            const result = await fusionixClient.analyzeCapsule(capsule.id);
            if (!result.success || !result.analysis) {
                const errStr = result.error || 'Unknown analysis failure';
                channel.appendLine(`[Ctrl+Z for Bugs AI Error]: ${errStr}`);

                if (errStr.includes('ECONNREFUSED') || errStr.includes('Failed to connect')) {
                    vscode.window.showErrorMessage('Ctrl+Z for Bugs: Backend unavailable.');
                } else if (errStr.includes('not configured')) {
                    vscode.window.showErrorMessage('Ctrl+Z for Bugs: AI provider is not configured.');
                } else {
                    vscode.window.showErrorMessage(`Ctrl+Z for Bugs: Failed to analyze bug. ${errStr}`);
                }
                return;
            }

            const analysis = result.analysis;
            capsule.aiAnalysis = analysis;
            capsule.ai = analysis;
            bugCapsuleStore.setLatest(capsule);

            channel.appendLine('==================================================');
            channel.appendLine('🤖 CTRL+Z FOR BUGS — AI ANALYSIS');
            channel.appendLine('==================================================');
            channel.appendLine(`Confidence: ${analysis.confidence.toUpperCase()}`);
            channel.appendLine('');
            channel.appendLine('🎯 Root Cause:');
            channel.appendLine(analysis.rootCause);
            channel.appendLine('');
            channel.appendLine('🧠 Why It Happened:');
            channel.appendLine(analysis.explanation);
            channel.appendLine('');
            channel.appendLine('💡 Suggested Fix:');
            channel.appendLine(analysis.suggestedFix);
            channel.appendLine('');
            if (analysis.codeChange) {
                channel.appendLine('🛠 Proposed Code Change:');
                const cc = typeof analysis.codeChange === 'string'
                    ? analysis.codeChange
                    : (analysis.codeChange?.proposedCode || '');
                channel.appendLine(cc);
                channel.appendLine('');
            }
            channel.appendLine('==================================================');

            AnalysisWebviewPanel.render(capsule, analysis);

            vscode.window
                .showInformationMessage(
                    `🤖 Ctrl+Z for Bugs: ${analysis.rootCause}`,
                    'View Analysis'
                )
                .then(action => {
                    if (action === 'View Analysis') {
                        AnalysisWebviewPanel.render(capsule, analysis);
                    }
                });
        }
    );
}

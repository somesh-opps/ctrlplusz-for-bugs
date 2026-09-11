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
exports.analyzeBugCapsule = analyzeBugCapsule;
const vscode = __importStar(require("vscode"));
const fusionixClient_1 = require("../api/fusionixClient");
const analysisWebview_1 = require("../ui/analysisWebview");
const bugCapsuleStore_1 = require("./bugCapsuleStore");
async function analyzeBugCapsule(targetCapsule, options = {}) {
    const capsule = targetCapsule || bugCapsuleStore_1.bugCapsuleStore.getLatest();
    if (!capsule) {
        vscode.window.showInformationMessage('Ctrl+Z for Bugs: No bug capsule available for analysis.');
        return;
    }
    // If analysis already exists and user did not explicitly request re-analysis, reveal it immediately
    if (capsule.aiAnalysis && !options.forceReanalyze) {
        analysisWebview_1.AnalysisWebviewPanel.render(capsule, capsule.aiAnalysis);
        return;
    }
    const channel = vscode.window.createOutputChannel('Ctrl+Z for Bugs');
    channel.appendLine('');
    channel.appendLine('==================================================');
    channel.appendLine(`🔴 BUG DETECTED: [${capsule.id}]`);
    const cmd = capsule.terminal?.command
        || capsule.events?.find(e => e.type === 'terminal_command')?.data?.command
        || 'N/A';
    channel.appendLine(`Command: ${cmd}`);
    channel.appendLine(`Error: ${capsule.error.name} - ${capsule.error.message}`);
    channel.appendLine('🤖 ANALYZING WITH CTRL+Z FOR BUGS AI...');
    channel.appendLine('==================================================');
    channel.show(true);
    await vscode.window.withProgress({
        location: vscode.ProgressLocation.Notification,
        title: 'Ctrl+Z for Bugs: 🤖 Analyzing bug with AI...',
        cancellable: false
    }, async () => {
        // Ensure capsule is on the backend first
        const sendRes = await fusionixClient_1.fusionixClient.sendCapsule(capsule);
        if (!sendRes.success && (sendRes.error?.includes('ECONNREFUSED') || sendRes.error?.includes('Failed to connect'))) {
            channel.appendLine(`[Ctrl+Z for Bugs Error]: Backend unavailable.`);
            vscode.window.showErrorMessage('Ctrl+Z for Bugs: Backend unavailable.');
            return;
        }
        const result = await fusionixClient_1.fusionixClient.analyzeCapsule(capsule.id);
        if (!result.success || !result.analysis) {
            const errStr = result.error || 'Unknown analysis failure';
            channel.appendLine(`[Ctrl+Z for Bugs AI Error]: ${errStr}`);
            if (errStr.includes('ECONNREFUSED') || errStr.includes('Failed to connect')) {
                vscode.window.showErrorMessage('Ctrl+Z for Bugs: Backend unavailable.');
            }
            else if (errStr.includes('not configured')) {
                vscode.window.showErrorMessage('Ctrl+Z for Bugs: AI provider is not configured.');
            }
            else {
                vscode.window.showErrorMessage(`Ctrl+Z for Bugs: Failed to analyze bug. ${errStr}`);
            }
            return;
        }
        const analysis = result.analysis;
        capsule.aiAnalysis = analysis;
        capsule.ai = analysis;
        bugCapsuleStore_1.bugCapsuleStore.setLatest(capsule);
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
        analysisWebview_1.AnalysisWebviewPanel.render(capsule, analysis);
        vscode.window
            .showInformationMessage(`🤖 Ctrl+Z for Bugs: ${analysis.rootCause}`, 'View Analysis')
            .then(action => {
            if (action === 'View Analysis') {
                analysisWebview_1.AnalysisWebviewPanel.render(capsule, analysis);
            }
        });
    });
}
//# sourceMappingURL=bugAnalysisAction.js.map
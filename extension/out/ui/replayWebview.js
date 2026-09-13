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
exports.ReplayWebviewPanel = void 0;
const vscode = __importStar(require("vscode"));
const bugAnalysisAction_1 = require("../capsule/bugAnalysisAction");
const capsuleViewer_1 = require("../capsule/capsuleViewer");
const locationNavigator_1 = require("../capsule/locationNavigator");
const replayTimelineBuilder_1 = require("../replay/replayTimelineBuilder");
const analysisWebview_1 = require("./analysisWebview");
class ReplayWebviewPanel {
    static currentPanel;
    panel;
    disposables = [];
    capsule;
    timeline;
    currentStepIndex = 0; // 0-indexed
    static render(capsule, initialStep = 1) {
        if (ReplayWebviewPanel.currentPanel) {
            ReplayWebviewPanel.currentPanel.panel.reveal(vscode.ViewColumn.Beside);
            ReplayWebviewPanel.currentPanel.update(capsule, initialStep);
            return ReplayWebviewPanel.currentPanel;
        }
        const panel = vscode.window.createWebviewPanel('ctrlpluszReplay', `▶ Ctrl+Z for Bugs: Replay [${capsule.error.name}]`, vscode.ViewColumn.Beside, {
            enableScripts: true,
            retainContextWhenHidden: true
        });
        ReplayWebviewPanel.currentPanel = new ReplayWebviewPanel(panel, capsule, initialStep);
        return ReplayWebviewPanel.currentPanel;
    }
    constructor(panel, capsule, initialStep) {
        this.panel = panel;
        this.capsule = capsule;
        this.timeline = (0, replayTimelineBuilder_1.buildReplayTimeline)(capsule);
        this.currentStepIndex = Math.max(0, Math.min(initialStep - 1, this.timeline.totalSteps - 1));
        this.update(capsule, initialStep);
        this.panel.onDidDispose(() => this.dispose(), null, this.disposables);
        this.panel.webview.onDidReceiveMessage(async (message) => {
            switch (message.command) {
                case 'openLocation': {
                    const loc = (this.capsule.error.locations && this.capsule.error.locations.length > 0)
                        ? this.capsule.error.locations[0]
                        : (this.capsule.error.file ? { file: this.capsule.error.file, line: this.capsule.error.line ?? 1, column: this.capsule.error.column } : undefined);
                    if (loc) {
                        await (0, locationNavigator_1.openErrorLocation)(loc);
                    }
                    else {
                        vscode.window.showWarningMessage('Ctrl+Z for Bugs: No failure location available.');
                    }
                    break;
                }
                case 'openAiAnalysis': {
                    if (this.capsule.aiAnalysis) {
                        analysisWebview_1.AnalysisWebviewPanel.render(this.capsule, this.capsule.aiAnalysis);
                    }
                    else {
                        vscode.window.showInformationMessage('Ctrl+Z for Bugs: Running AI analysis...');
                        await (0, bugAnalysisAction_1.analyzeBugCapsule)(this.capsule);
                    }
                    break;
                }
                case 'viewCapsule': {
                    (0, capsuleViewer_1.displayBugCapsule)(this.capsule);
                    break;
                }
                case 'copyText': {
                    if (message.text) {
                        await vscode.env.clipboard.writeText(message.text);
                        vscode.window.showInformationMessage(`Ctrl+Z for Bugs: ${message.label || 'Content'} copied to clipboard.`);
                    }
                    break;
                }
                case 'stepChange': {
                    if (typeof message.stepIndex === 'number') {
                        this.currentStepIndex = Math.max(0, Math.min(message.stepIndex, this.timeline.totalSteps - 1));
                    }
                    break;
                }
            }
        }, null, this.disposables);
    }
    update(capsule, stepNumber) {
        this.capsule = capsule;
        this.timeline = (0, replayTimelineBuilder_1.buildReplayTimeline)(capsule);
        if (typeof stepNumber === 'number') {
            this.currentStepIndex = Math.max(0, Math.min(stepNumber - 1, this.timeline.totalSteps - 1));
        }
        this.panel.title = `▶ Ctrl+Z for Bugs: Replay [${capsule.error.name}]`;
        this.panel.webview.html = this.getHtml();
    }
    getCurrentStepIndex() {
        return this.currentStepIndex;
    }
    getTimeline() {
        return this.timeline;
    }
    getHtml() {
        const capsule = this.capsule;
        const timeline = this.timeline;
        const primaryLoc = capsule.error.locations && capsule.error.locations.length > 0
            ? capsule.error.locations[0]
            : (capsule.error.file ? { file: capsule.error.file, line: capsule.error.line ?? 1, column: capsule.error.column } : undefined);
        const locStr = primaryLoc
            ? `${primaryLoc.file}:${primaryLoc.line}${primaryLoc.column ? `:${primaryLoc.column}` : ''}`
            : 'Location unknown';
        const termCmd = capsule.terminal?.command
            || capsule.events?.find(e => e.type === 'terminal_command')?.data?.command
            || 'N/A';
        const codeContextList = Array.isArray(capsule.codeContext)
            ? capsule.codeContext
            : (capsule.codeContext ? [capsule.codeContext] : (capsule.sourceContext || []));
        const firstSourceCode = codeContextList[0]?.snippet || codeContextList[0]?.code;
        const aiAnalysis = capsule.ai || capsule.aiAnalysis;
        const git = capsule.gitContext || capsule.git;
        // Prepare JSON payload for client-side stepper interactivity
        const timelineJson = JSON.stringify(timeline).replace(/</g, '\\u003c');
        return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Ctrl+Z for Bugs | Replay Investigation</title>
    <style>
        :root {
            --bg: var(--vscode-editor-background, #0f172a);
            --fg: var(--vscode-editor-foreground, #f1f5f9);
            --card-bg: rgba(30, 41, 59, 0.7);
            --card-border: rgba(255, 255, 255, 0.08);
            --accent: #6366f1;
            --accent-gradient: linear-gradient(135deg, #6366f1 0%, #a855f7 100%);
            --danger: #f43f5e;
            --success: #10b981;
            --warning: #f59e0b;
            --font: var(--vscode-font-family, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif);
            --code-font: var(--vscode-editor-font-family, Menlo, Monaco, "Fira Code", monospace);
        }
        * { box-sizing: border-box; }
        body {
            font-family: var(--font);
            color: var(--fg);
            background-color: var(--bg);
            padding: 24px;
            margin: 0;
            line-height: 1.6;
        }
        .header {
            border-bottom: 2px solid var(--card-border);
            padding-bottom: 16px;
            margin-bottom: 24px;
        }
        .brand {
            display: flex;
            align-items: center;
            gap: 8px;
            font-size: 0.85rem;
            font-weight: 700;
            letter-spacing: 0.12em;
            text-transform: uppercase;
            color: #818cf8;
            margin-bottom: 6px;
        }
        .title-row {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 16px;
            flex-wrap: wrap;
        }
        h1 {
            font-size: 1.6rem;
            margin: 0;
            font-weight: 800;
            letter-spacing: -0.02em;
            background: var(--accent-gradient);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
        }
        .disclaimer-badge {
            font-size: 0.75rem;
            font-weight: 700;
            padding: 4px 12px;
            border-radius: 9999px;
            text-transform: uppercase;
            letter-spacing: 0.05em;
            color: #38bdf8;
            background: rgba(56, 189, 248, 0.1);
            border: 1px solid rgba(56, 189, 248, 0.25);
        }
        .tagline {
            font-size: 0.9rem;
            color: #94a3b8;
            margin-top: 4px;
            font-style: italic;
        }
        .card {
            background: var(--card-bg);
            border: 1px solid var(--card-border);
            border-radius: 10px;
            padding: 18px 20px;
            margin-bottom: 20px;
            box-shadow: 0 4px 16px rgba(0, 0, 0, 0.2);
            backdrop-filter: blur(8px);
        }
        .card-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            margin-bottom: 12px;
        }
        .card-title {
            display: flex;
            align-items: center;
            gap: 8px;
            font-size: 0.95rem;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.06em;
            color: #94a3b8;
        }
        .badge {
            font-size: 0.75rem;
            font-weight: 700;
            padding: 3px 10px;
            border-radius: 9999px;
            text-transform: uppercase;
        }
        .badge.danger { background: rgba(239, 68, 68, 0.15); color: #fca5a5; border: 1px solid rgba(239, 68, 68, 0.3); }
        .badge.info { background: rgba(99, 102, 241, 0.15); color: #a5b4fc; border: 1px solid rgba(99, 102, 241, 0.3); }
        .badge.step { background: rgba(16, 185, 129, 0.15); color: #6ee7b7; border: 1px solid rgba(16, 185, 129, 0.3); }

        /* Replay Player */
        .player-card {
            border: 2px solid #6366f1;
            background: linear-gradient(180deg, rgba(30, 41, 59, 0.9) 0%, rgba(15, 23, 42, 0.9) 100%);
        }
        .player-top {
            display: flex;
            align-items: center;
            justify-content: space-between;
            margin-bottom: 16px;
        }
        .step-indicator {
            font-size: 1.1rem;
            font-weight: 800;
            color: #818cf8;
        }
        .player-controls {
            display: flex;
            gap: 8px;
        }
        button {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            padding: 7px 14px;
            border-radius: 6px;
            font-size: 0.85rem;
            font-weight: 600;
            cursor: pointer;
            border: 1px solid var(--card-border);
            background: rgba(255, 255, 255, 0.08);
            color: var(--fg);
            transition: all 0.2s ease;
        }
        button:hover:not(:disabled) {
            background: rgba(255, 255, 255, 0.16);
            border-color: rgba(255, 255, 255, 0.2);
        }
        button:disabled {
            opacity: 0.4;
            cursor: not-allowed;
        }
        button.primary {
            background: #6366f1;
            color: #ffffff;
            border-color: #6366f1;
        }
        button.primary:hover:not(:disabled) {
            background: #4f46e5;
        }
        pre {
            font-family: var(--code-font);
            background: #020617;
            border: 1px solid rgba(255, 255, 255, 0.1);
            border-radius: 6px;
            padding: 12px 14px;
            overflow-x: auto;
            margin: 8px 0 0 0;
            font-size: 0.85rem;
            color: #7dd3fc;
            line-height: 1.5;
        }
        code {
            font-family: var(--code-font);
        }

        /* Timeline Flow */
        .timeline-container {
            margin: 24px 0;
        }
        .timeline-item {
            display: flex;
            align-items: flex-start;
            gap: 16px;
            padding: 12px 16px;
            border-radius: 8px;
            cursor: pointer;
            align-items: center;
            gap: 12px;
            padding: 10px 14px;
            background: var(--surface);
            border: 1px solid var(--border);
            border-radius: 6px;
            cursor: pointer;
            transition: all 0.15s ease;
        }
        .timeline-item:hover {
            background: var(--surface-hover);
            border-color: #4b5563;
        }
        .timeline-item.active {
            border-color: var(--primary);
            background: rgba(56, 189, 248, 0.08);
        }
        .timeline-node {
            width: 26px;
            height: 26px;
            border-radius: 50%;
            background: #1e293b;
            color: #f1f5f9;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 0.8rem;
            font-weight: 700;
            border: 1px solid var(--border);
        }
        .timeline-item.active .timeline-node {
            background: var(--primary);
            color: #0b0f19;
            border-color: var(--primary);
        }
        .timeline-arrow {
            text-align: center;
            color: var(--border);
            font-size: 0.8rem;
            margin: -4px 0;
        }
        pre {
            background: var(--code-bg);
            border: 1px solid var(--border);
            border-radius: 6px;
            padding: 12px;
            overflow-x: auto;
            margin: 8px 0 0 0;
            font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
            font-size: 0.85rem;
            color: #f8fafc;
        }
        code {
            font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        }
        .details-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 16px;
            margin-top: 16px;
        }
        .disclaimer-badge {
            background: rgba(245, 158, 11, 0.1);
            color: var(--warning);
            border: 1px solid rgba(245, 158, 11, 0.2);
            font-size: 0.75rem;
            padding: 2px 8px;
            border-radius: 4px;
        }
    </style>
</head>
<body>
    <div class="header">
        <div class="title-row">
            <h1>▶ Replay Investigation</h1>
            <span class="disclaimer-badge">Evidence Reconstruction</span>
        </div>
        <div class="tagline">"If you can't reproduce it, replay it." — Step through the captured sequence surrounding the failure.</div>
    </div>

    <!-- BUG SUMMARY -->
    <div class="card">
        <div class="card-header">
            <div class="card-title">🔴 BUG SUMMARY</div>
            <span class="badge danger">${escapeHtml(capsule.error.name)}</span>
        </div>
        <div><strong>Message:</strong> ${escapeHtml(capsule.error.message)}</div>
        <div style="margin-top: 6px;"><strong>Location:</strong> <code style="color: #38bdf8;">${escapeHtml(locStr)}</code></div>
        <div style="margin-top: 6px;"><strong>Command:</strong> <code style="color: #a5b4fc;">${escapeHtml(termCmd)}</code></div>
    </div>

    <!-- REPLAY PLAYER -->
    <div class="card player-card">
        <div class="player-top">
            <div>
                <div class="card-title">🎬 EVIDENCE STEPPER</div>
                <div class="step-indicator" id="step-counter">Step 1 / ${timeline.totalSteps}</div>
            </div>
            <div class="player-controls">
                <button id="btn-prev" onclick="prevStep()">◀ Previous</button>
                <button id="btn-next" class="primary" onclick="nextStep()">Next ▶</button>
                <button id="btn-restart" onclick="restart()">↺ Restart</button>
            </div>
        </div>

        <div id="step-content-area">
            <!-- Dynamic step contents rendered here by JavaScript -->
        </div>
    </div>

    <!-- VISUAL REPLAY TIMELINE -->
    <div class="card">
        <div class="card-title" style="margin-bottom: 16px;">⏱️  REPLAY TIMELINE (CLICK ANY EVENT TO JUMP)</div>
        <div class="timeline-container" id="timeline-list">
            ${timeline.events.map((evt, idx) => `
                <div class="timeline-item ${idx === 0 ? 'active' : ''}" id="tl-item-${idx}" onclick="jumpToStep(${idx})">
                    <div class="timeline-node">${evt.stepNumber}</div>
                    <div style="flex: 1;">
                        <div style="font-weight: 700; color: #f1f5f9;">${escapeHtml(evt.title)} <span class="badge info" style="margin-left: 8px;">${evt.type.toUpperCase()}</span></div>
                        <div style="font-size: 0.85rem; color: #94a3b8; margin-top: 2px;">${escapeHtml(evt.description)}</div>
                    </div>
                </div>
                ${idx < timeline.events.length - 1 ? '<div class="timeline-arrow">↓</div>' : ''}
            `).join('')}
        </div>
    </div>

    <!-- COMPREHENSIVE EVIDENCE SECTIONS -->
    <div class="details-grid">
        <!-- SOURCE AT FAILURE -->
        <div class="card">
            <div class="card-header">
                <div class="card-title">📂 SOURCE AT FAILURE</div>
                ${primaryLoc ? `<button class="primary" style="padding: 4px 10px; font-size: 0.8rem;" onclick="vscode.postMessage({ command: 'openLocation' })">Open File</button>` : ''}
            </div>
            <div><code>${escapeHtml(locStr)}</code></div>
            ${firstSourceCode ? `
                <pre><code>${escapeHtml(firstSourceCode)}</code></pre>
            ` : '<div style="color: #94a3b8; margin-top: 8px;">(No source context captured)</div>'}
        </div>

        <!-- AI ANALYSIS -->
        <div class="card">
            <div class="card-header">
                <div class="card-title">🤖 AI ANALYSIS</div>
                <button class="primary" style="padding: 4px 10px; font-size: 0.8rem;" onclick="vscode.postMessage({ command: 'openAiAnalysis' })">View Analysis</button>
            </div>
            ${aiAnalysis ? `
                <div><strong>Confidence:</strong> <span class="badge step">${aiAnalysis.confidence.toUpperCase()}</span></div>
                <div style="margin-top: 6px;"><strong>Root Cause:</strong> ${escapeHtml(aiAnalysis.rootCause)}</div>
                <div style="margin-top: 6px;"><strong>Suggested Fix:</strong> ${escapeHtml(aiAnalysis.suggestedFix)}</div>
            ` : '<div style="color: #94a3b8;">Analysis not yet performed. Click "View Analysis" to run.</div>'}
        </div>

        <!-- ENVIRONMENT -->
        <div class="card">
            <div class="card-title" style="margin-bottom: 12px;">⚙️  ENVIRONMENT</div>
            ${capsule.environment ? `
                <div><strong>Platform:</strong> ${escapeHtml(capsule.environment.platform)} (${escapeHtml(capsule.environment.arch || 'unknown')})</div>
                <div><strong>VS Code:</strong> ${escapeHtml(capsule.environment.vscodeVersion || 'unknown')}</div>
                ${capsule.environment.workspace ? `<div><strong>Workspace:</strong> <code>${escapeHtml(capsule.environment.workspace)}</code></div>` : ''}
            ` : '<div style="color: #94a3b8;">Not captured</div>'}
        </div>

        <!-- GIT STATE -->
        <div class="card">
            <div class="card-title" style="margin-bottom: 12px;">🌿 GIT STATE</div>
            ${git ? `
                <div><strong>Branch:</strong> ${escapeHtml(git.branch || 'detached HEAD')}</div>
                <div><strong>Commit:</strong> <code>${escapeHtml(git.commit || 'unknown')}</code></div>
                <div><strong>State:</strong> ${git.dirty ? '<span class="badge danger">DIRTY</span>' : '<span class="badge step">CLEAN</span>'}</div>
                ${git.changedFiles && git.changedFiles.length > 0 ? `
                    <div style="margin-top: 4px;"><strong>Changed Files:</strong> ${git.changedFiles.length} files</div>
                ` : ''}
            ` : '<div style="color: #94a3b8;">Not a git repository / unavailable</div>'}
        </div>
    </div>

    <!-- FOOTER ACTIONS -->
    <div style="display: flex; gap: 12px; margin-top: 24px; padding-top: 16px; border-top: 1px solid var(--card-border);">
        ${primaryLoc ? `<button class="primary" onclick="vscode.postMessage({ command: 'openLocation' })">📂 Open Failure Location</button>` : ''}
        <button onclick="vscode.postMessage({ command: 'openAiAnalysis' })">🤖 Open AI Analysis View</button>
        <button onclick="vscode.postMessage({ command: 'viewCapsule' })">📋 View Full Bug Capsule</button>
    </div>

    <script>
        const vscode = acquireVsCodeApi();
        const timeline = ${timelineJson};
        let currentIdx = ${this.currentStepIndex};

        function renderStep() {
            const total = timeline.events.length;
            const evt = timeline.events[currentIdx];

            document.getElementById('step-counter').textContent = 'Step ' + (currentIdx + 1) + ' / ' + total;
            document.getElementById('btn-prev').disabled = (currentIdx === 0);
            document.getElementById('btn-next').disabled = (currentIdx === total - 1);

            // Update visual timeline highlight
            for (let i = 0; i < total; i++) {
                const el = document.getElementById('tl-item-' + i);
                if (el) {
                    if (i === currentIdx) {
                        el.classList.add('active');
                    } else {
                        el.classList.remove('active');
                    }
                }
            }

            // Render detail area based on event type
            let detailHtml = '';
            const typeBadge = '<span class="badge info">' + escape(evt.type.toUpperCase()) + '</span>';

            detailHtml += '<div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px;">';
            detailHtml += '  <div style="font-size: 1.15rem; font-weight: 700; color: #f1f5f9;">' + escape(evt.title) + '</div>';
            detailHtml += '  ' + typeBadge;
            detailHtml += '</div>';
            detailHtml += '<div style="font-size: 0.95rem; color: #cbd5e1; margin-bottom: 12px;">' + escape(evt.description) + '</div>';

            if (evt.type === 'command') {
                detailHtml += '<pre><code>$ ' + escape(evt.metadata?.command || '') + '</code></pre>';
            } else if (evt.type === 'terminal-output') {
                const out = evt.metadata?.fullOutput || evt.metadata?.outputSnippet || '';
                detailHtml += '<pre style="max-height: 200px;"><code>' + escape(out) + '</code></pre>';
            } else if (evt.type === 'error') {
                const stack = evt.metadata?.stack || (evt.metadata?.name + ': ' + evt.metadata?.message);
                detailHtml += '<pre style="max-height: 200px; color: #fca5a5;"><code>' + escape(stack) + '</code></pre>';
            } else if (evt.type === 'source-location') {
                detailHtml += '<div style="margin-bottom: 8px;"><button class="primary" onclick="vscode.postMessage({ command: \\'openLocation\\' })">📂 Open ' + escape(evt.metadata?.file || 'File') + ' at Line ' + (evt.metadata?.line || 1) + '</button></div>';
                if (evt.metadata?.sourceSnippet && evt.metadata.sourceSnippet !== 'Not captured') {
                    detailHtml += '<pre><code>' + escape(evt.metadata.sourceSnippet) + '</code></pre>';
                }
            } else if (evt.type === 'git-state') {
                detailHtml += '<div style="background: rgba(15, 23, 42, 0.6); padding: 10px; border-radius: 6px; font-size: 0.9rem;">';
                detailHtml += '<div><strong>Branch:</strong> ' + escape(evt.metadata?.branch || 'detached') + '</div>';
                detailHtml += '<div><strong>Commit:</strong> ' + escape(evt.metadata?.commit || 'unknown') + '</div>';
                detailHtml += '<div><strong>Dirty State:</strong> ' + (evt.metadata?.dirty ? 'DIRTY' : 'CLEAN') + '</div>';
                detailHtml += '</div>';
            } else if (evt.type === 'environment') {
                detailHtml += '<div style="background: rgba(15, 23, 42, 0.6); padding: 10px; border-radius: 6px; font-size: 0.9rem;">';
                detailHtml += '<div><strong>Platform:</strong> ' + escape(evt.metadata?.platform || '') + ' (' + escape(evt.metadata?.arch || '') + ')</div>';
                detailHtml += '<div><strong>VS Code Version:</strong> ' + escape(evt.metadata?.vscodeVersion || '') + '</div>';
                detailHtml += '</div>';
            } else if (evt.type === 'ai-analysis') {
                detailHtml += '<div style="margin-bottom: 10px;"><button class="primary" onclick="vscode.postMessage({ command: \\'openAiAnalysis\\' })">🤖 Open Full AI Bug Analysis</button></div>';
                detailHtml += '<div style="background: rgba(15, 23, 42, 0.6); padding: 12px; border-radius: 6px; font-size: 0.9rem;">';
                detailHtml += '<div><strong>Confidence:</strong> ' + escape(evt.metadata?.confidence || 'MEDIUM') + '</div>';
                detailHtml += '<div style="margin-top: 6px;"><strong>Suggested Fix:</strong> ' + escape(evt.metadata?.suggestedFix || '') + '</div>';
                detailHtml += '</div>';
            }

            document.getElementById('step-content-area').innerHTML = detailHtml;

            vscode.postMessage({ command: 'stepChange', stepIndex: currentIdx });
        }

        function prevStep() {
            if (currentIdx > 0) {
                currentIdx--;
                renderStep();
            }
        }

        function nextStep() {
            if (currentIdx < timeline.events.length - 1) {
                currentIdx++;
                renderStep();
            }
        }

        function restart() {
            currentIdx = 0;
            renderStep();
        }

        function jumpToStep(idx) {
            if (idx >= 0 && idx < timeline.events.length) {
                currentIdx = idx;
                renderStep();
            }
        }

        function escape(str) {
            if (!str) return '';
            return String(str)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#039;');
        }

        // Initialize view
        renderStep();
    </script>
</body>
</html>`;
    }
    dispose() {
        ReplayWebviewPanel.currentPanel = undefined;
        this.panel.dispose();
        for (const d of this.disposables) {
            d.dispose();
        }
        this.disposables = [];
    }
}
exports.ReplayWebviewPanel = ReplayWebviewPanel;
function escapeHtml(str) {
    if (!str) {
        return '';
    }
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}
//# sourceMappingURL=replayWebview.js.map
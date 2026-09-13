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
exports.formatBugCapsule = formatBugCapsule;
exports.displayBugCapsule = displayBugCapsule;
const vscode = __importStar(require("vscode"));
const replayTimelineBuilder_1 = require("../replay/replayTimelineBuilder");
/**
 * Formats a Bug Capsule into a clean, human-readable structured document.
 */
function formatBugCapsule(capsule, correlations) {
    const lines = [];
    const sep = '==================================================';
    const subsep = '--------------------------------------------------';
    lines.push(sep);
    lines.push('⌨️  CTRL+Z FOR BUGS — BUG CAPSULE INSPECTION');
    lines.push(sep);
    lines.push('');
    // BUG SECTION
    lines.push('📦 BUG');
    lines.push(subsep);
    lines.push(`• Capsule ID:        ${capsule.id}`);
    if (capsule.sessionId) {
        lines.push(`• Session ID:        ${capsule.sessionId}`);
    }
    const capsuleTimestamp = capsule.timestamp ?? capsule.createdAt ?? Date.now();
    lines.push(`• Timestamp:         ${new Date(capsuleTimestamp).toISOString()} (${capsuleTimestamp})`);
    lines.push(`• Source:            ${capsule.source || 'development'}`);
    lines.push(`• Status:            ${capsule.status || capsule.lifecycle?.status || 'investigating'}`);
    lines.push(`• Events Count:      ${capsule.events?.length ?? 0}`);
    lines.push('');
    // ERROR SECTION
    lines.push('🔴 ERROR');
    lines.push(subsep);
    lines.push(`• Name:              ${capsule.error.name}`);
    lines.push(`• Message:           ${capsule.error.message}`);
    if (capsule.error.locations && capsule.error.locations.length > 0) {
        const loc = capsule.error.locations[0];
        lines.push(`• Primary Location:  ${loc.file}:${loc.line}${loc.column ? `:${loc.column}` : ''}`);
        if (capsule.error.locations.length > 1) {
            lines.push('• Other Locations:');
            for (let i = 1; i < capsule.error.locations.length; i++) {
                const l = capsule.error.locations[i];
                lines.push(`    - ${l.file}:${l.line}${l.column ? `:${l.column}` : ''}`);
            }
        }
    }
    else if (capsule.error.file) {
        lines.push(`• Primary Location:  ${capsule.error.file}:${capsule.error.line ?? 1}${capsule.error.column ? `:${capsule.error.column}` : ''}`);
    }
    else {
        lines.push('• Primary Location:  Unknown');
    }
    if (capsule.error.stack) {
        lines.push('• Stack Trace:');
        for (const stackLine of capsule.error.stack.split('\n')) {
            lines.push(`    ${stackLine}`);
        }
    }
    lines.push('');
    // SOURCE SECTION
    lines.push('📂 SOURCE');
    lines.push(subsep);
    const codeContextList = Array.isArray(capsule.codeContext)
        ? capsule.codeContext
        : (capsule.codeContext ? [capsule.codeContext] : (capsule.sourceContext || []));
    if (codeContextList.length > 0) {
        for (const ctx of codeContextList) {
            lines.push(`• File:              ${ctx.file}`);
            lines.push(`• Line:              ${ctx.line}${ctx.column ? `:${ctx.column}` : ''}`);
            const snippet = ctx.snippet || ctx.code;
            if (snippet) {
                lines.push('• Snippet:');
                for (const snippetLine of snippet.split('\n')) {
                    lines.push(`    ${snippetLine}`);
                }
            }
        }
    }
    else {
        lines.push('• (No local source context snippet available)');
    }
    lines.push('');
    // TERMINAL SECTION
    lines.push('💻 TERMINAL');
    lines.push(subsep);
    const termCommand = capsule.terminal?.command
        || capsule.events?.find(e => e.type === 'terminal_command')?.data?.command
        || 'N/A';
    const termName = capsule.terminal?.name
        || capsule.events?.find(e => e.type === 'terminal_command')?.data?.terminalName
        || 'terminal';
    const termExit = capsule.terminal?.exitCode !== undefined
        ? capsule.terminal.exitCode
        : capsule.events?.find(e => e.type === 'terminal_output')?.data?.exitCode;
    const termOutput = capsule.terminal?.output
        || capsule.events?.find(e => e.type === 'terminal_output')?.data?.output
        || '';
    lines.push(`• Terminal Name:     ${termName}`);
    lines.push(`• Command:           ${termCommand}`);
    lines.push(`• Exit Code:         ${termExit !== undefined ? termExit : 'N/A'}`);
    if (termOutput) {
        lines.push('• Captured Output:');
        for (const outLine of termOutput.trim().split('\n')) {
            lines.push(`    ${outLine}`);
        }
    }
    lines.push('');
    // GIT SECTION
    lines.push('🌿 GIT');
    lines.push(subsep);
    const git = capsule.gitContext || capsule.git;
    if (git) {
        lines.push(`• Branch:            ${git.branch || 'detached'}`);
        lines.push(`• Commit:            ${git.commit || 'unknown'}`);
        lines.push(`• Dirty State:       ${git.dirty ? 'DIRTY (uncommitted changes)' : 'CLEAN'}`);
        if (git.changedFiles && git.changedFiles.length > 0) {
            lines.push(`• Changed Files (${git.changedFiles.length}):`);
            for (const f of git.changedFiles) {
                lines.push(`    - ${f}`);
            }
        }
        else {
            lines.push('• Changed Files:     None');
        }
    }
    else {
        lines.push('• Git Context:       Not a git repository / unavailable');
    }
    lines.push('');
    // ENVIRONMENT SECTION
    lines.push('⚙️  ENVIRONMENT');
    lines.push(subsep);
    if (capsule.environment) {
        lines.push(`• Platform:          ${capsule.environment.platform}`);
        lines.push(`• Architecture:      ${capsule.environment.arch || 'unknown'}`);
        lines.push(`• VS Code Version:   ${capsule.environment.vscodeVersion || 'unknown'}`);
        if (capsule.environment.workspace) {
            lines.push(`• Workspace:         ${capsule.environment.workspace}`);
        }
    }
    else {
        lines.push('• Environment:       Not captured');
    }
    lines.push('');
    // AI ANALYSIS SECTION
    const aiAnalysis = capsule.ai || capsule.aiAnalysis;
    if (aiAnalysis) {
        lines.push('🤖 AI ANALYSIS');
        lines.push(subsep);
        lines.push(`• Confidence:        ${aiAnalysis.confidence.toUpperCase()}`);
        lines.push(`• Root Cause:        ${aiAnalysis.rootCause}`);
        lines.push(`• Why It Happened:   ${aiAnalysis.explanation}`);
        lines.push(`• Suggested Fix:     ${aiAnalysis.suggestedFix}`);
        const codeChange = typeof aiAnalysis.codeChange === 'string'
            ? aiAnalysis.codeChange
            : (aiAnalysis.codeChange?.proposedCode || '');
        if (codeChange) {
            lines.push('• Proposed Code Change:');
            for (const ccLine of codeChange.split('\n')) {
                lines.push(`    ${ccLine}`);
            }
        }
        lines.push('');
    }
    // CORRELATIONS SECTION
    if (correlations && correlations.length > 0) {
        lines.push('🔗 DEV ↔ PRODUCTION CORRELATIONS');
        lines.push(subsep);
        for (const c of correlations) {
            lines.push(`• Match:             [${c.capsuleId}] (${c.source.toUpperCase()})`);
            lines.push(`• Confidence:        ${c.confidence.toUpperCase()} (${c.score}%)`);
            lines.push(`• Reasons:`);
            for (const r of c.reasons) {
                lines.push(`    ✓ ${r}`);
            }
            lines.push('');
        }
    }
    // REPLAY / INVESTIGATION SECTION
    const timeline = (0, replayTimelineBuilder_1.buildReplayTimeline)(capsule);
    lines.push('🎬 REPLAY / INVESTIGATION');
    lines.push(subsep);
    lines.push(`• Captured Events:   ${timeline.totalSteps} events`);
    lines.push(`• Replay Available:  Run "Ctrl+Z for Bugs: Replay Last Bug" or click "▶ Replay Bug"`);
    lines.push('• Replay Timeline:');
    for (const evt of timeline.events) {
        lines.push(`    ${evt.stepNumber}. ${evt.title} (${evt.type.toUpperCase()}): ${evt.description}`);
    }
    lines.push('');
    lines.push(sep);
    return lines.join('\n');
}
/**
 * Displays the formatted Bug Capsule in the dedicated output channel.
 */
function displayBugCapsule(capsule, outputChannel, correlations) {
    const channel = outputChannel || vscode.window.createOutputChannel('Ctrl+Z for Bugs');
    channel.clear();
    channel.appendLine(formatBugCapsule(capsule, correlations));
    channel.show(true);
}
//# sourceMappingURL=capsuleViewer.js.map
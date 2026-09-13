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
exports.AnalysisWebviewPanel = void 0;
const vscode = __importStar(require("vscode"));
const bugAnalysisAction_1 = require("../capsule/bugAnalysisAction");
const capsuleViewer_1 = require("../capsule/capsuleViewer");
const locationNavigator_1 = require("../capsule/locationNavigator");
const replayWebview_1 = require("./replayWebview");
class AnalysisWebviewPanel {
    static currentPanel;
    panel;
    disposables = [];
    static render(capsule, analysis) {
        if (AnalysisWebviewPanel.currentPanel) {
            AnalysisWebviewPanel.currentPanel.panel.reveal(vscode.ViewColumn.Beside);
            AnalysisWebviewPanel.currentPanel.update(capsule, analysis);
            return;
        }
        const panel = vscode.window.createWebviewPanel('ctrlpluszAnalysis', `Ctrl+Z for Bugs: ${capsule.error.name}`, vscode.ViewColumn.Beside, { enableScripts: true, retainContextWhenHidden: true });
        AnalysisWebviewPanel.currentPanel = new AnalysisWebviewPanel(panel, capsule, analysis);
    }
    constructor(panel, capsule, analysis) {
        this.panel = panel;
        this.update(capsule, analysis);
        this.panel.onDidDispose(() => this.dispose(), null, this.disposables);
        this.panel.webview.onDidReceiveMessage(async (message) => {
            switch (message.command) {
                case 'openFile': {
                    const loc = (capsule.error.locations && capsule.error.locations.length > 0)
                        ? capsule.error.locations[0]
                        : (capsule.error.file ? { file: capsule.error.file, line: capsule.error.line ?? 1, column: capsule.error.column } : undefined);
                    if (loc) {
                        await (0, locationNavigator_1.openErrorLocation)(loc);
                    }
                    break;
                }
                case 'viewCapsule': {
                    (0, capsuleViewer_1.displayBugCapsule)(capsule);
                    break;
                }
                case 'copyFix': {
                    const txt = typeof analysis.codeChange === 'string'
                        ? analysis.codeChange : (analysis.codeChange?.proposedCode || '');
                    if (txt) {
                        await vscode.env.clipboard.writeText(txt);
                        vscode.window.showInformationMessage('Ctrl+Z for Bugs: Proposed code change copied to clipboard.');
                    }
                    break;
                }
                case 'reanalyze': {
                    vscode.window.showInformationMessage('Ctrl+Z for Bugs: Re-analyzing bug capsule with AI...');
                    await (0, bugAnalysisAction_1.analyzeBugCapsule)(capsule, { forceReanalyze: true });
                    break;
                }
                case 'replayBug': {
                    replayWebview_1.ReplayWebviewPanel.render(capsule);
                    break;
                }
            }
        }, null, this.disposables);
    }
    update(capsule, analysis) {
        this.panel.title = `Ctrl+Z for Bugs: ${capsule.error.name}`;
        this.panel.webview.html = this.getHtml(capsule, analysis);
    }
    getHtml(capsule, analysis) {
        // Confidence — use real numeric value from analysis if present, otherwise just HIGH/MEDIUM/LOW
        const conf = (analysis.confidence || 'medium').toLowerCase();
        const confNumeric = typeof analysis.confidenceScore === 'number'
            ? `${Math.round(analysis.confidenceScore)}%`
            : null;
        const confLevelLabel = conf === 'high' ? 'HIGH' : conf === 'low' ? 'LOW' : 'MEDIUM';
        const confComplete = `ANALYSIS COMPLETE &middot; ${confLevelLabel} CONFIDENCE`;
        // Location
        const loc = (capsule.error.locations && capsule.error.locations.length > 0)
            ? capsule.error.locations[0]
            : (capsule.error.file ? { file: capsule.error.file, line: capsule.error.line ?? 1, column: capsule.error.column, functionName: undefined } : undefined);
        const hasLoc = Boolean(loc && loc.file);
        const locFile = loc?.file || '';
        const locLine = loc?.line || 0;
        const locCol = loc?.column || 0;
        const locFn = loc?.functionName || '';
        const locStr = locFile ? `${locFile}:${locLine}${locCol ? `:${locCol}` : ''}` : 'Location unknown';
        // Code change
        const codeChangeText = typeof analysis.codeChange === 'string'
            ? analysis.codeChange : (analysis.codeChange?.proposedCode || '');
        // Git context
        const git = (capsule.gitContext || capsule.git);
        const gitBranch = typeof git?.branch === 'string' ? git.branch : '';
        const gitCommit = typeof git?.commitHash === 'string' ? git.commitHash : (typeof git?.commit === 'string' ? git.commit : '');
        const gitAuthor = typeof git?.author === 'string' ? git.author : '';
        const gitMsg = typeof git?.commitMessage === 'string' ? git.commitMessage : '';
        // Environment
        const env = capsule.environment;
        const platform = typeof env?.platform === 'string' ? env.platform : process.platform;
        const nodeVer = typeof env?.nodeVersion === 'string' ? env.nodeVersion : process.version;
        const capsuleIdShort = capsule.id ? capsule.id.substring(0, 8) : 'N/A';
        // Stack trace
        const stackLines = (capsule.error.stack || '').split('\n')
            .filter(l => l.trim().startsWith('at ')).slice(0, 6);
        const stackHtml = stackLines.length > 0
            ? stackLines.map((line, i) => {
                const t = e(line.trim());
                if (i === 0) {
                    return `<div class="st-line st-primary">${t}</div>`;
                }
                return `<div class="st-line st-muted pl4">${t}</div>`;
            }).join('')
            : `<div class="st-line st-muted">${e(capsule.error.stack || '(no stack trace)')}</div>`;
        // Evidence items from available context
        const evidenceItems = [];
        if (capsule.error.stack) {
            evidenceItems.push({ label: 'Stack trace:', detail: 'Captured from terminal exception' });
        }
        if (locFile) {
            evidenceItems.push({ label: 'Source context:', detail: `${locFile}${gitCommit ? ` (commit ${gitCommit.substring(0, 7)})` : ''}` });
        }
        if (gitBranch || gitCommit) {
            evidenceItems.push({ label: 'Git context:', detail: `Branch: ${gitBranch || 'unknown'}${gitMsg ? ` — ${gitMsg.substring(0, 60)}` : ''}` });
        }
        if (nodeVer) {
            evidenceItems.push({ label: 'Terminal output:', detail: `Process exited (${String(nodeVer)})` });
        }
        if (platform) {
            evidenceItems.push({ label: 'Environment:', detail: `${String(platform)} · VS Code Extension · Capsule #${capsuleIdShort}` });
        }
        const evidenceHtml = evidenceItems.map(item => `<div class="ev-item">
                <span class="ev-check">&#x2713;</span>
                <div><span class="ev-label">${e(item.label)}</span> <span class="ev-detail">${e(item.detail)}</span></div>
            </div>`).join('');
        // Diff viewer
        const diffHtml = codeChangeText ? buildDiff(codeChangeText, e) : '';
        // Root cause + explanation with code highlight
        const rootHtml = hlcode(e(analysis.rootCause || '(No root cause available)'));
        const explainHtml = hlcode(e(analysis.explanation || '(No explanation available)'));
        const fixHtml = hlcode(e(analysis.suggestedFix || '(No fix suggestion available)'));
        return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Ctrl+Z for Bugs &mdash; Developer Diagnosis Report</title>
<style>
/* ====================================================================
   CTRL+Z FOR BUGS — STITCH DARK DESIGN SYSTEM
   All CSS is self-contained; no external CDN required.
   ==================================================================== */
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
:root {
    --bg:      #181818;
    --editor:  #1e1e1e;
    --surface: #202022;
    --side:    #252526;
    --input:   #2d2d30;
    --inputH:  #383838;
    --border:  #333333;
    --borderS: #2d2d2d;
    --borderH: #404040;
    --text:    #cccccc;
    --textM:   #858585;
    --textB:   #f0f0f0;
    --blue:    #007acc;
    --blueH:   #0062a3;
    --accent:  #3794ff;
    --errT:    #f85149;
    --errBg:   rgba(248,81,73,.15);
    --addBg:   rgba(46,160,67,.18);
    --addT:    #7ee787;
    --delBg:   rgba(248,81,73,.15);
    --delT:    #f85149;
    --amber:   #f6b73c;
    --teal:    #4ec9b0;
    --mono: 'JetBrains Mono','Fira Code',Menlo,Monaco,Consolas,'Courier New',monospace;
}
html, body { height: 100%; }
body {
    font-family: 'Segoe UI',-apple-system,BlinkMacSystemFont,Roboto,Helvetica,Arial,sans-serif;
    background: var(--bg);
    color: var(--text);
    font-size: 12px;
    line-height: 1.5;
    -webkit-font-smoothing: antialiased;
    display: flex;
    flex-direction: column;
}
::selection { background: #264f78; color: white; }
::-webkit-scrollbar { width: 10px; height: 10px; }
::-webkit-scrollbar-track { background: #181818; }
::-webkit-scrollbar-thumb { background: #333; border-radius: 2px; }
::-webkit-scrollbar-thumb:hover { background: #444; }
button:focus-visible { outline: 1px solid #007fd4; outline-offset: -1px; }
details summary::-webkit-details-marker { display: none; }

/* ── Header ──────────────────────────────────────────────────────── */
.vsc-hdr {
    position: sticky; top: 0; z-index: 30;
    background: var(--side);
    border-bottom: 1px solid var(--border);
    padding: 7px 14px;
    display: flex; align-items: center; justify-content: space-between;
}
.hdr-left { display: flex; align-items: center; gap: 12px; }
.brand-icon {
    width: 20px; height: 20px; border-radius: 2px;
    background: var(--editor); border: 1px solid #3c3c3c;
    color: var(--accent); font-family: var(--mono);
    font-size: 11px; font-weight: 600;
    display: flex; align-items: center; justify-content: center;
}
.brand-name {
    font-family: var(--mono); font-size: 11px;
    text-transform: uppercase; letter-spacing: .07em;
    color: var(--textB); font-weight: 600;
}
.brand-ver {
    font-family: var(--mono); font-size: 10px;
    color: var(--textM); background: var(--editor);
    padding: 1px 6px; border-radius: 2px; border: 1px solid var(--border);
}
.hdr-sep { color: #3c3c3c; }
.hdr-ctx { font-family: var(--mono); font-size: 11px; color: var(--textM); }
.hdr-right { display: flex; align-items: center; gap: 10px; }
.status-pill {
    display: inline-flex; align-items: center; gap: 6px;
    padding: 4px 10px; border-radius: 2px;
    background: #1a2e1d; border: 1px solid #27492c;
    font-family: var(--mono); font-size: 11px;
}
.status-dot {
    width: 6px; height: 6px; border-radius: 50%;
    background: #3fb950; animation: pulse 2s infinite;
}
@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:.5} }
.status-lbl { color: var(--addT); text-transform: uppercase; letter-spacing: .06em; font-size: 10px; font-weight: 600; }
.status-pct { color: var(--textB); font-weight: 600; padding-left: 2px; }

/* ── Main ────────────────────────────────────────────────────────── */
.vsc-main {
    flex: 1; overflow-y: auto;
    padding: 14px;
    padding-bottom: 58px;
    display: flex; flex-direction: column; gap: 12px;
    max-width: 960px; width: 100%; margin: 0 auto;
}

/* ── Card / Section ──────────────────────────────────────────────── */
.card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 2px;
    overflow: hidden;
}
.card-toolbar {
    background: var(--side);
    border-bottom: 1px solid var(--border);
    padding: 6px 12px;
    display: flex; align-items: center; justify-content: space-between;
}
.card-toolbar-left { display: flex; align-items: center; gap: 8px; font-family: var(--mono); font-size: 11px; }
.card-toolbar-right { display: flex; align-items: center; gap: 8px; }
.card-body { padding: 12px; }
.card-sep { width: 8px; height: 8px; border-radius: 1px; flex-shrink: 0; }
.card-label {
    font-family: var(--mono); font-size: 11px;
    text-transform: uppercase; letter-spacing: .07em;
    font-weight: 600; color: var(--textB);
}
.card-sublabel {
    font-family: var(--mono); font-size: 10px; color: var(--textM);
    text-transform: uppercase; letter-spacing: .07em;
    background: var(--bg); padding: 2px 6px;
    border-radius: 2px; border: 1px solid var(--borderS);
}
.card-sublabel-green {
    font-family: var(--mono); font-size: 10px; color: var(--addT);
    background: #1a2e1d; padding: 2px 6px;
    border-radius: 2px; border: 1px solid #27492c;
}
.sep-line {
    border: none; border-top: 1px solid var(--borderS); margin: 8px 0;
}

/* ── Error section ───────────────────────────────────────────────── */
.err-banner {
    background: var(--editor);
    padding: 10px 12px;
}
.err-headline {
    font-family: var(--mono); font-size: 13px; font-weight: 700;
    color: var(--errT); margin-bottom: 6px; word-break: break-word;
}
.err-meta {
    display: flex; flex-wrap: wrap; align-items: center;
    gap: 6px; font-family: var(--mono); font-size: 11px; color: var(--textM);
    margin-bottom: 10px;
}
.err-meta-val { color: var(--text); }
.err-meta-pill {
    color: var(--teal); background: var(--input); padding: 1px 6px;
    border-radius: 2px; border: 1px solid var(--borderH);
}
.err-meta-link {
    color: var(--accent); cursor: pointer; background: none; border: none;
    font-family: var(--mono); font-size: 11px;
}
.err-meta-link:hover { text-decoration: underline; }

/* Stack trace */
.stack-box {
    background: #141414; border: 1px solid var(--borderS);
    border-radius: 2px; padding: 10px 12px;
    font-family: var(--mono); font-size: 11px; line-height: 1.9;
}
.stack-inner { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.stack-lines { flex: 1; min-width: 0; }
.st-line { word-break: break-all; }
.st-primary { color: var(--textB); }
.st-muted { color: var(--textM); }
.pl4 { padding-left: 16px; }
.stack-btns { display: flex; gap: 6px; flex-shrink: 0; }

/* ── Root Cause ──────────────────────────────────────────────────── */
.root-body { padding: 10px 12px; }
.root-text {
    font-size: 13px; color: var(--textB); line-height: 1.7; margin-bottom: 10px;
}
.root-text code {
    font-family: var(--mono); font-size: 11px;
    background: var(--input); padding: 1px 6px;
    border-radius: 2px; border: 1px solid var(--borderH);
    color: #9cdcfe;
}
.root-sig {
    font-family: var(--mono); font-size: 11px; color: var(--textM);
    display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 6px;
}
.root-sig code { color: var(--textB); background: var(--bg); padding: 1px 4px; border-radius: 2px; }
.root-sig-link { color: var(--accent); cursor: pointer; background: none; border: none; font-family: var(--mono); font-size: 11px; }
.root-sig-link:hover { text-decoration: underline; }

/* ── 2-col grid ──────────────────────────────────────────────────── */
.two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
@media (max-width: 580px) { .two-col { grid-template-columns: 1fr; } }

/* ── Why it happened ─────────────────────────────────────────────── */
.why-body { padding: 10px 12px; font-size: 12px; color: var(--text); line-height: 1.65; }
.why-body code { font-family: var(--mono); font-size: 11px; background: var(--bg); padding: 1px 4px; border-radius: 2px; }
.why-scope {
    font-family: var(--mono); font-size: 11px; color: var(--textM);
    margin-top: 10px; padding-top: 8px; border-top: 1px solid var(--borderS);
}
.why-scope code { color: #9cdcfe; background: var(--bg); padding: 1px 4px; border-radius: 2px; }
.why-scope .teal { color: var(--teal); }

/* ── Recommended Fix ─────────────────────────────────────────────── */
.fix-body { padding: 10px 12px; font-size: 12px; color: var(--text); line-height: 1.65; }
.fix-body code { font-family: var(--mono); font-size: 11px; background: var(--input); padding: 1px 6px; border-radius: 2px; border: 1px solid var(--borderH); color: #9cdcfe; }
.causal-chain {
    display: flex; align-items: center; gap: 6px;
    margin-top: 10px; padding-top: 8px; border-top: 1px solid var(--borderS);
    font-family: var(--mono); font-size: 10px; color: var(--textM);
    flex-wrap: wrap; overflow-x: auto;
}
.cpill { padding: 2px 6px; border-radius: 2px; background: var(--bg); border: 1px solid #3c3c3c; color: var(--text); }
.cpill-amber { color: #f6b73c; border-color: var(--borderH); }
.cpill-err { background: #3a1d1d; border-color: #6b2525; color: var(--errT); font-weight: 500; }
.carrow { color: var(--textM); }

/* ── Diff viewer ─────────────────────────────────────────────────── */
.diff-tbl-wrap { background: var(--editor); overflow-x: auto; }
.diff-tbl { width: 100%; border-collapse: collapse; font-family: var(--mono); font-size: 12px; }
.diff-tbl td { padding: 3px 0; }
.d-ln {
    width: 40px; text-align: right; padding-right: 10px;
    user-select: none; color: var(--textM);
    border-right: 1px solid var(--borderS); font-size: 11px;
    background: rgba(24,24,24,.6);
}
.d-sign { width: 20px; text-align: center; user-select: none; background: rgba(24,24,24,.6); }
.d-code { padding-left: 12px; padding-right: 16px; white-space: pre; }
.d-ctx:hover { background: var(--side); }
.d-ctx .d-code { color: #d4d4d4; }
.d-del { background: #3b1d1d; border-top: 1px solid #542429; border-bottom: 1px solid #542429; }
.d-del .d-ln { color: var(--errT); background: #311717; border-color: #542429; }
.d-del .d-sign { color: var(--errT); font-weight: bold; background: #311717; }
.d-del .d-code { color: var(--errT); }
.d-add { background: #1a3824; border-top: 1px solid #244b2d; border-bottom: 1px solid #244b2d; }
.d-add .d-ln { color: var(--addT); background: #14291c; border-color: #244b2d; }
.d-add .d-sign { color: var(--addT); font-weight: bold; background: #14291c; }
.d-add .d-code { color: var(--addT); }
.diff-fallback { padding: 10px 12px; }
.diff-fallback pre {
    background: var(--editor); border: 1px solid var(--borderS); border-radius: 2px;
    padding: 10px 12px; overflow-x: auto; font-family: var(--mono); font-size: 12px;
    color: var(--addT); line-height: 1.7; white-space: pre-wrap;
}
.stat-a { color: var(--addT); }
.stat-d { color: var(--errT); }
.copy-fb { font-family: var(--mono); font-size: 10px; color: var(--addT); opacity: 0; transition: opacity .2s; }
.copy-fb.vis { opacity: 1; }

/* ── Evidence ────────────────────────────────────────────────────── */
.ev-summary {
    cursor: pointer; background: var(--side); padding: 6px 12px;
    display: flex; align-items: center; justify-content: space-between;
    border-bottom: 1px solid var(--border);
    font-family: var(--mono); font-size: 11px; color: var(--textB); font-weight: 600;
    user-select: none;
}
.ev-summary:hover { background: #2a2a2c; }
.ev-left { display: flex; align-items: center; gap: 6px; }
.ev-chevron { font-size: 9px; color: var(--textM); transition: transform .15s; display: inline-block; }
details[open] .ev-chevron { transform: rotate(90deg); }
.ev-count { color: var(--textM); font-weight: normal; }
.ev-list { padding: 10px; background: var(--bg); display: flex; flex-direction: column; gap: 6px; }
.ev-item {
    display: flex; align-items: flex-start; gap: 8px;
    background: #1f2022; padding: 8px; border-radius: 2px;
    border: 1px solid var(--border);
    font-family: var(--mono); font-size: 11px;
}
.ev-check { color: #3fb950; font-weight: bold; flex-shrink: 0; }
.ev-label { color: var(--textB); font-weight: 500; }
.ev-detail { color: var(--text); margin-left: 4px; }

/* ── Metadata table (location + env) ────────────────────────────── */
.meta-card { background: var(--surface); border: 1px solid var(--border); border-radius: 2px; padding: 10px; }
.meta-hdr {
    display: flex; justify-content: space-between; align-items: center;
    padding-bottom: 6px; border-bottom: 1px solid var(--borderS);
    margin-bottom: 8px; font-family: var(--mono); font-size: 10px;
    text-transform: uppercase; letter-spacing: .06em; color: var(--textM);
}
.meta-hdr-title { font-weight: 600; color: var(--textB); }
.meta-hdr-open { color: var(--accent); background: none; border: none; font-family: var(--mono); font-size: 10px; cursor: pointer; }
.meta-hdr-open:hover { text-decoration: underline; }
.meta-hdr-tag {
    color: var(--textM); background: var(--bg);
    padding: 1px 6px; border-radius: 2px; border: 1px solid var(--borderS);
    font-size: 10px; text-transform: lowercase;
}
.meta-row { display: flex; justify-content: space-between; gap: 8px; font-family: var(--mono); font-size: 11px; line-height: 1.8; }
.meta-key { color: var(--textM); }
.meta-val { color: var(--textB); text-align: right; word-break: break-all; }
.meta-val-code { color: var(--teal); background: var(--bg); padding: 1px 4px; border-radius: 2px; border: 1px solid var(--borderS); }

/* ── Buttons ─────────────────────────────────────────────────────── */
button { cursor: pointer; }
.btn {
    display: inline-flex; align-items: center; gap: 4px;
    padding: 4px 10px; border-radius: 2px; font-family: var(--mono); font-size: 11px;
    font-weight: 500; border: 1px solid var(--border);
    background: var(--input); color: var(--text);
    transition: background .1s, color .1s; white-space: nowrap;
}
.btn:hover { background: var(--inputH); color: var(--textB); }
.btn-primary { background: var(--blue); border-color: var(--blue); color: white; font-weight: 500; }
.btn-primary:hover { background: var(--blueH); }
.btn-sm { padding: 2px 8px; font-size: 10px; }
.btn-accent { color: var(--accent); background: transparent; border: none; font-family: var(--mono); font-size: 10px; }
.btn-accent:hover { color: #9fcaff; text-decoration: underline; }

/* ── Action bar ──────────────────────────────────────────────────── */
.act-bar {
    position: fixed; bottom: 0; left: 0; right: 0; z-index: 40;
    background: var(--side); border-top: 1px solid var(--border);
    padding: 6px 14px;
    display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px;
}
.act-grp { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }

/* ── Toast ───────────────────────────────────────────────────────── */
.toast {
    position: fixed; bottom: 50px; right: 14px; z-index: 50;
    background: var(--side); border: 1px solid #3c3c3c; color: var(--textB);
    padding: 5px 12px; border-radius: 2px; font-family: var(--mono); font-size: 11px;
    display: flex; align-items: center; gap: 6px;
    pointer-events: none; opacity: 0;
    transform: translateY(6px); transition: opacity .15s, transform .15s;
}
.toast.show { opacity: 1; transform: translateY(0); }
.toast-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--accent); }

/* ── Loading/empty states ────────────────────────────────────────── */
.state-center {
    background: var(--surface); border: 1px solid var(--border); border-radius: 2px;
    padding: 40px 24px; display: flex; flex-direction: column;
    align-items: center; justify-content: center; text-align: center; gap: 12px;
}
.spin {
    width: 20px; height: 20px; border: 3px solid var(--borderS);
    border-top-color: var(--accent); border-radius: 50%;
    animation: sp .7s linear infinite;
}
@keyframes sp { to { transform: rotate(360deg); } }
</style>
</head>
<body>

<!-- ── HEADER ───────────────────────────────────────────────────────── -->
<header class="vsc-hdr">
    <div class="hdr-left">
        <div style="display:flex;align-items:center;gap:8px">
            <div class="brand-icon">&#x2388;</div>
            <div style="display:flex;align-items:center;gap:8px">
                <span class="brand-name">CTRL+Z FOR BUGS</span>
                <span class="brand-ver">v1.4</span>
            </div>
        </div>
        <span class="hdr-sep">|</span>
        <span class="hdr-ctx">BUG ANALYSIS</span>
    </div>
    <div class="hdr-right">
        <div class="status-pill">
            <span class="status-dot"></span>
            <span class="status-lbl">${confComplete}</span>
            ${confNumeric ? `<span class="status-pct">${confNumeric}</span>` : ''}
        </div>
    </div>
</header>

<!-- ── MAIN ─────────────────────────────────────────────────────────── -->
<main class="vsc-main">

    <!-- 1. DIAGNOSTIC REPORT -->
    <div class="card">
        <div class="card-toolbar">
            <div class="card-toolbar-left">
                <span class="card-sep" style="background:#f85149"></span>
                <span class="card-label">Diagnostic Report</span>
                <span class="hdr-sep">&middot;</span>
                <span style="color:var(--errT);background:#3a1d1d;padding:2px 8px;border-radius:2px;border:1px solid #5c2424;font-family:var(--mono);font-size:11px;font-weight:500">Runtime Exception</span>
            </div>
            <div style="display:flex;align-items:center;gap:8px;font-family:var(--mono);font-size:10px;color:var(--textM)">
                <span>Detected just now</span>
                <span>&middot;</span>
                ${hasLoc ? `<button class="btn-accent" onclick="vscode.postMessage({ command: 'openFile' })">${e(locStr)}</button>` : `<span>${e(locStr)}</span>`}
            </div>
        </div>
        <div class="err-banner">
            <div class="err-headline">${e(capsule.error.name)}: ${e(capsule.error.message)}</div>
            <div class="err-meta">
                ${locFile ? `<span class="err-meta-val">${e(locFile)}</span><span>&middot;</span><span>line ${locLine}</span><span>&middot;</span>` : ''}
                ${locFn ? `<code class="err-meta-pill">${e(locFn)}()</code><span>&middot;</span>` : ''}
                <span>Detected just now</span>
            </div>
            <div class="stack-box">
                <div class="stack-inner">
                    <div class="stack-lines">${stackHtml}</div>
                    <div class="stack-btns">
                        ${hasLoc ? `<button class="btn btn-sm" onclick="vscode.postMessage({ command: 'openFile' })">[Jump to Error]</button>` : ''}
                        <button class="btn btn-sm" onclick="copyStackTrace()">[Copy Trace]</button>
                    </div>
                </div>
            </div>
        </div>
    </div>

    <!-- 2. ROOT CAUSE -->
    <div class="card">
        <div class="card-toolbar">
            <div class="card-toolbar-left">
                <span class="card-sep" style="background:var(--amber)"></span>
                <span class="card-label">Root Cause</span>
            </div>
            <span class="card-sublabel">ANALYSIS</span>
        </div>
        <div class="root-body">
            <p class="root-text">${rootHtml}</p>
            <hr class="sep-line">
            <div class="root-sig">
                <div>
                    Signature:
                    <code>${e(locFn || capsule.error.name)}${locFn ? '(...)' : ''}</code>
                    ${hasLoc ? `in <button class="root-sig-link" onclick="vscode.postMessage({ command: 'openFile' })">${e(locFile)}:${locLine}</button>` : ''}
                </div>
                ${locFn ? `<span style="font-size:10px;color:var(--textM)">SOURCE CONTEXT</span>` : ''}
            </div>
        </div>
    </div>

    <!-- 3+4. WHY IT HAPPENED + RECOMMENDED FIX -->
    <div class="two-col">
        <div class="card" style="display:flex;flex-direction:column;justify-content:space-between">
            <div>
                <div class="card-toolbar">
                    <span class="card-label">Why It Happened</span>
                    <span class="card-sublabel">CALL CONTEXT</span>
                </div>
                <div class="why-body">${explainHtml}</div>
            </div>
            <div class="why-scope" style="padding:0 12px 10px">
                Scope:
                <code>${e(locFile ? locFile.split('/').pop() || locFile : capsule.error.name)}</code>
                &rarr;
                <code class="teal">${e(locFn || capsule.error.name)}</code>
            </div>
        </div>
        <div class="card" style="display:flex;flex-direction:column;justify-content:space-between">
            <div>
                <div class="card-toolbar">
                    <span class="card-label">Recommended Fix</span>
                    <span class="card-sublabel">AI ANALYSIS</span>
                </div>
                <div class="fix-body">${fixHtml}</div>
            </div>
            <div class="causal-chain" style="padding:0 12px 10px">
                <span class="cpill">${e(capsule.error.name.replace('Error', '') || 'Error')} context</span>
                <span class="carrow">&rarr;</span>
                <span class="cpill cpill-amber">${e(capsule.error.name)}</span>
                <span class="carrow">&rarr;</span>
                <span class="cpill cpill-err">runtime ${e(capsule.error.name)}</span>
            </div>
        </div>
    </div>

    <!-- 5. PROPOSED CODE CHANGE -->
    ${diffHtml ? `<div class="card">
        <div class="card-toolbar">
            <div class="card-toolbar-left">
                <span class="card-label" style="font-size:11px">PROPOSED CHANGE</span>
                <span class="hdr-sep">|</span>
                ${hasLoc ? `<button class="btn-accent" onclick="vscode.postMessage({ command: 'openFile' })">${e(locFile)} &middot; line ${locLine}</button>` : ''}
            </div>
            <div class="card-toolbar-right">
                <span class="copy-fb" id="copyFeedback">Copied</span>
                <button class="btn btn-sm" onclick="copyCodeChange()">[ Copy Code Change ]</button>
            </div>
        </div>
        ${diffHtml}
    </div>` : ''}

    <!-- 6. EVIDENCE USED -->
    ${evidenceItems.length > 0 ? `<div class="card">
        <details open>
            <summary class="ev-summary">
                <div class="ev-left">
                    <span class="ev-chevron">&#x25B6;</span>
                    <span>EVIDENCE USED</span>
                    <span class="ev-count">(${evidenceItems.length} sources verified)</span>
                </div>
                <span style="font-family:var(--mono);font-size:10px;color:var(--textM)">Click to collapse</span>
            </summary>
            <div class="ev-list">${evidenceHtml}</div>
        </details>
    </div>` : ''}

    <!-- 7. LOCATION + ENVIRONMENT (2-col) -->
    <div class="two-col">
        <div class="meta-card">
            <div class="meta-hdr">
                <span class="meta-hdr-title">Location</span>
                ${hasLoc ? `<button class="meta-hdr-open" onclick="vscode.postMessage({ command: 'openFile' })">[open]</button>` : ''}
            </div>
            ${locFile ? `<div class="meta-row"><span class="meta-key">File:</span><span class="meta-val">${e(locFile)}</span></div>` : ''}
            <div class="meta-row"><span class="meta-key">Position:</span><span class="meta-val">Line ${locLine}${locCol ? `, Col ${locCol}` : ''}</span></div>
            ${locFn ? `<div class="meta-row"><span class="meta-key">Scope:</span><span class="meta-val"><code class="meta-val-code">${e(locFn)}()</code></span></div>` : ''}
            ${gitBranch ? `<div class="meta-row"><span class="meta-key">Branch:</span><span class="meta-val">${e(gitBranch)}</span></div>` : ''}
            ${gitCommit ? `<div class="meta-row"><span class="meta-key">Commit:</span><span class="meta-val">${e(gitCommit.substring(0, 8))}</span></div>` : ''}
            ${gitMsg ? `<div class="meta-row"><span class="meta-key">Message:</span><span class="meta-val">${e(gitMsg.substring(0, 50))}</span></div>` : ''}
        </div>
        <div class="meta-card">
            <div class="meta-hdr">
                <span class="meta-hdr-title">Environment &amp; Runtime</span>
                <span class="meta-hdr-tag">capsule #${capsuleIdShort}</span>
            </div>
            <div class="meta-row"><span class="meta-key">Host OS:</span><span class="meta-val">${e(String(platform))}</span></div>
            <div class="meta-row"><span class="meta-key">Editor:</span><span class="meta-val">VS Code Extension</span></div>
            <div class="meta-row"><span class="meta-key">Runtime:</span><span class="meta-val">${e(String(nodeVer))}</span></div>
            <div class="meta-row"><span class="meta-key">Source:</span><span class="meta-val">${e(capsule.source || 'development')}</span></div>
            <div class="meta-row"><span class="meta-key">Status:</span><span class="meta-val">${e(capsule.status || 'investigating')}</span></div>
        </div>
    </div>

</main>

<!-- ── ACTION BAR ────────────────────────────────────────────────────── -->
<footer class="act-bar">
    <div class="act-grp">
        <button class="btn btn-primary" onclick="vscode.postMessage({ command: 'replayBug' })">
            &#x25B6; Replay Bug
        </button>
        ${hasLoc ? `<button class="btn" onclick="vscode.postMessage({ command: 'openFile' })">Open Error Location</button>` : ''}
        <button class="btn" onclick="vscode.postMessage({ command: 'viewCapsule' })">Inspect Capsule</button>
    </div>
    <div class="act-grp">
        ${codeChangeText ? `<button class="btn" onclick="vscode.postMessage({ command: 'copyFix' })">Copy Code Change</button>` : ''}
        <button class="btn" onclick="vscode.postMessage({ command: 'reanalyze' })">Re-analyze</button>
    </div>
</footer>

<!-- ── TOAST ─────────────────────────────────────────────────────────── -->
<div class="toast" id="ideToast">
    <span class="toast-dot"></span>
    <span id="ideToastText">Action dispatched</span>
</div>

<script>
const vscode = acquireVsCodeApi();

function notify(text) {
    const t = document.getElementById('ideToast');
    document.getElementById('ideToastText').textContent = text;
    t.classList.add('show');
    setTimeout(() => t.classList.remove('show'), 1900);
}

function copyCodeChange() {
    vscode.postMessage({ command: 'copyFix' });
    const fb = document.getElementById('copyFeedback');
    if (fb) { fb.classList.add('vis'); setTimeout(() => fb.classList.remove('vis'), 1600); }
    notify('Copied to clipboard');
}

function copyStackTrace() {
    const lines = Array.from(document.querySelectorAll('.st-line'))
        .map(el => el.textContent.trim()).filter(Boolean).join('\\n');
    if (navigator && navigator.clipboard) { navigator.clipboard.writeText(lines).catch(() => {}); }
    notify('Stack trace copied to clipboard');
}
</script>
</body>
</html>`;
    }
    dispose() {
        AnalysisWebviewPanel.currentPanel = undefined;
        this.panel.dispose();
        for (const d of this.disposables) {
            d.dispose();
        }
        this.disposables = [];
    }
}
exports.AnalysisWebviewPanel = AnalysisWebviewPanel;
// ── Helpers ──────────────────────────────────────────────────────────────────
function e(str) {
    if (str === null || str === undefined) {
        return '';
    }
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
}
/** Wrap `backtick` words in inline code tags */
function hlcode(escaped) {
    return escaped.replace(/`([^`]+)`/g, '<code>$1</code>');
}
/** Build a diff table from unified diff or plain code */
function buildDiff(codeChange, escFn) {
    const lines = codeChange.split('\n');
    const hasDiff = lines.some(l => l.startsWith('+') || l.startsWith('-'));
    if (!hasDiff) {
        return `<div class="diff-fallback"><pre><code>${escFn(codeChange)}</code></pre></div>`;
    }
    let addCount = 0;
    let delCount = 0;
    let ln = 1;
    const rows = lines
        .filter(l => !l.startsWith('@@') && !l.startsWith('---') && !l.startsWith('+++'))
        .map(line => {
        if (line.startsWith('+')) {
            addCount++;
            return `<tr class="d-add"><td class="d-ln">${ln}</td><td class="d-sign">+</td><td class="d-code">${escFn(line.slice(1))}</td></tr>`;
        }
        else if (line.startsWith('-')) {
            delCount++;
            return `<tr class="d-del"><td class="d-ln">${ln++}</td><td class="d-sign">-</td><td class="d-code"><s style="opacity:.7">${escFn(line.slice(1))}</s></td></tr>`;
        }
        else {
            const code = escFn(line.startsWith(' ') ? line.slice(1) : line);
            return `<tr class="d-ctx"><td class="d-ln">${ln++}</td><td class="d-sign"></td><td class="d-code">${code}</td></tr>`;
        }
    }).join('');
    return `<div class="diff-tbl-wrap"><table class="diff-tbl"><tbody>${rows}</tbody></table></div>
<div style="background:#1a1a1a;border-top:1px solid var(--borderS);padding:4px 12px;display:flex;align-items:center;gap:10px;font-family:var(--mono);font-size:10px;color:var(--textM)">
    <span class="stat-a">+${addCount} line${addCount !== 1 ? 's' : ''}</span>
    <span class="stat-d">-${delCount} line${delCount !== 1 ? 's' : ''}</span>
    <span>&middot; Clean patch available</span>
</div>`;
}
//# sourceMappingURL=analysisWebview.js.map
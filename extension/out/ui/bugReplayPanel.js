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
exports.BugReplayPanel = void 0;
const vscode = __importStar(require("vscode"));
const bugAnalysisAction_1 = require("../capsule/bugAnalysisAction");
const capsuleViewer_1 = require("../capsule/capsuleViewer");
const locationNavigator_1 = require("../capsule/locationNavigator");
const replayWebview_1 = require("./replayWebview");
/**
 * Stitch-design Bug Detected panel.
 * Shows on terminal error detection before AI analysis runs.
 * Sections: error diagnostic, stack, code context, git, action bar.
 */
class BugReplayPanel {
    static currentPanel;
    panel;
    disposables = [];
    static render(capsule) {
        if (BugReplayPanel.currentPanel) {
            BugReplayPanel.currentPanel.panel.reveal(vscode.ViewColumn.Beside);
            BugReplayPanel.currentPanel.update(capsule);
            return;
        }
        const panel = vscode.window.createWebviewPanel('ctrlpluszBugDetected', `Bug Detected: ${capsule.error.name}`, vscode.ViewColumn.Beside, { enableScripts: true, retainContextWhenHidden: true });
        BugReplayPanel.currentPanel = new BugReplayPanel(panel, capsule);
    }
    constructor(panel, capsule) {
        this.panel = panel;
        this.update(capsule);
        this.panel.onDidDispose(() => this.dispose(), null, this.disposables);
        this.panel.webview.onDidReceiveMessage(async (message) => {
            switch (message.command) {
                case 'analyze':
                    await (0, bugAnalysisAction_1.analyzeBugCapsule)(capsule);
                    break;
                case 'viewCapsule':
                    (0, capsuleViewer_1.displayBugCapsule)(capsule);
                    break;
                case 'openReplay':
                    replayWebview_1.ReplayWebviewPanel.render(capsule);
                    break;
                case 'openLocation': {
                    const loc = (capsule.error.locations && capsule.error.locations.length > 0)
                        ? capsule.error.locations[0]
                        : (capsule.error.file ? { file: capsule.error.file, line: capsule.error.line ?? 1, column: capsule.error.column } : undefined);
                    if (loc) {
                        await (0, locationNavigator_1.openErrorLocation)(loc);
                    }
                    break;
                }
            }
        }, null, this.disposables);
    }
    update(capsule) {
        this.panel.webview.html = this.getHtmlContent(capsule);
    }
    dispose() {
        BugReplayPanel.currentPanel = undefined;
        this.panel.dispose();
        while (this.disposables.length) {
            const x = this.disposables.pop();
            if (x) {
                x.dispose();
            }
        }
    }
    getHtmlContent(capsule) {
        const error = capsule.error;
        const loc = (error.locations && error.locations.length > 0)
            ? error.locations[0]
            : (error.file ? { file: error.file, line: error.line ?? 1, column: error.column, functionName: undefined } : undefined);
        const hasLocation = Boolean(loc && loc.file);
        const locStr = loc ? `${loc.file}:${loc.line}${loc.column ? `:${loc.column}` : ''}` : 'No file location captured';
        const locFile = loc?.file || '';
        const locLine = loc?.line || 0;
        // Code context
        const rawCodeCtx = Array.isArray(capsule.codeContext)
            ? capsule.codeContext[0]
            : capsule.codeContext;
        const surroundingCode = rawCodeCtx?.surroundingCode
            || rawCodeCtx?.snippet
            || rawCodeCtx?.code
            || '';
        const symbolName = rawCodeCtx?.symbolName || loc?.functionName || '';
        // Git context
        const git = (capsule.gitContext || capsule.git);
        const branch = typeof git?.branch === 'string' ? git.branch : 'N/A';
        const commit = typeof git?.commitHash === 'string' ? git.commitHash : (typeof git?.commit === 'string' ? git.commit : 'N/A');
        const author = typeof git?.author === 'string' ? git.author : 'N/A';
        const commitMsg = typeof git?.commitMessage === 'string' ? git.commitMessage : 'N/A';
        // Stack trace lines
        const stackLines = (error.stack || '')
            .split('\n').filter(l => l.trim().startsWith('at ')).slice(0, 5);
        const stackHtml = stackLines.length > 0
            ? stackLines.map((line, i) => {
                const trimmed = e(line.trim());
                if (i === 0) {
                    return `<div class="stack-line primary">${trimmed}</div>`;
                }
                return `<div class="stack-line muted">&nbsp;&nbsp;&nbsp;&nbsp;${trimmed}</div>`;
            }).join('')
            : `<div class="stack-line muted">${e(error.stack || '(no stack trace)')}</div>`;
        return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Bug Detected — Ctrl+Z for Bugs</title>
<style>
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
:root {
    --bg: #181818; --surface: #1e1e1e; --panel: #222; --border: #333;
    --border-subtle: #2a2a2a; --text: #ccc; --muted: #858585; --bright: #fff;
    --blue: #0e639c; --blue-h: #1177bb; --accent: #3794ff;
    --err-text: #f48771; --err-bg: #211d1d; --err-border: #5a1d1d; --err-badge: #e51400;
    --amber: #f59e0b; --emerald: #10b981;
    --mono: 'JetBrains Mono','Fira Code',Menlo,Monaco,Consolas,'Courier New',monospace;
}
html, body { height: 100%; }
body { font-family: -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;
    background: var(--bg); color: var(--text); font-size: 13px; line-height: 1.5;
    -webkit-font-smoothing: antialiased; display: flex; flex-direction: column; }
::-webkit-scrollbar { width: 10px; height: 10px; }
::-webkit-scrollbar-track { background: #181818; }
::-webkit-scrollbar-thumb { background: #333; border-radius: 2px; }

/* Header */
.hdr { position: sticky; top: 0; z-index: 30; background: rgba(30,30,30,.95);
    backdrop-filter: blur(4px); border-bottom: 1px solid var(--border);
    padding: 8px 16px; display: flex; align-items: center; gap: 10px; }
.hdr-icon { width: 24px; height: 24px; border-radius: 4px; background: #252526;
    border: 1px solid var(--border); color: var(--accent); font-family: var(--mono);
    font-size: 11px; font-weight: bold; display: flex; align-items: center; justify-content: center; }
.hdr-name { font-weight: 500; color: var(--bright); font-size: 13px; }
.hdr-tag { font-size: 11px; color: var(--muted); margin-top: 1px; }
.bug-badge { margin-left: auto; display: inline-flex; align-items: center; gap: 6px;
    background: #2d1010; border: 1px solid var(--err-border); color: var(--err-text);
    padding: 3px 10px; border-radius: 3px; font-family: var(--mono); font-size: 11px;
    font-weight: 700; text-transform: uppercase; letter-spacing: .06em; }
.bug-badge-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--err-badge); }

/* Main */
.main { flex: 1; overflow-y: auto; padding: 14px; padding-bottom: 62px;
    display: flex; flex-direction: column; gap: 12px; }

/* Section */
.sec { background: var(--surface); border: 1px solid var(--border); border-radius: 4px; overflow: hidden; }
.sec-hdr { padding: 7px 14px; border-bottom: 1px solid var(--border-subtle);
    display: flex; align-items: center; justify-content: space-between; }
.sec-lbl { display: flex; align-items: center; gap: 6px; }
.sec-dot { width: 7px; height: 7px; border-radius: 50%; }
.sec-title { font-family: var(--mono); font-size: 11px; font-weight: 700;
    text-transform: uppercase; letter-spacing: .08em; color: var(--bright); }
.sec-sub { font-family: var(--mono); font-size: 11px; color: var(--muted); }
.sec-body { padding: 12px 14px; }

/* Error topbar */
.err-top { background: var(--err-bg); border-bottom: 1px solid var(--err-border);
    padding: 7px 14px; display: flex; align-items: center; justify-content: space-between; }
.err-left { display: flex; align-items: center; gap: 8px; }
.err-icon { width: 16px; height: 16px; border-radius: 50%; background: var(--err-badge);
    color: white; font-size: 10px; font-family: var(--mono); font-weight: bold;
    display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.err-report { font-family: var(--mono); font-size: 11px; text-transform: uppercase;
    letter-spacing: .08em; color: var(--err-text); font-weight: 600; }
.err-right { display: flex; align-items: center; gap: 10px;
    font-family: var(--mono); font-size: 11px; color: var(--muted); }
.loc-link { color: var(--accent); cursor: pointer; }
.loc-link:hover { text-decoration: underline; }
.err-body { padding: 14px; }
.err-headline { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; margin-bottom: 10px; }
.err-type { font-family: var(--mono); font-size: 14px; font-weight: 600; color: var(--bright); }
.err-msg { font-family: var(--mono); font-size: 13px; color: var(--err-text); }
.stack-area { background: #141414; border: 1px solid var(--border); border-radius: 3px;
    padding: 10px 12px; font-family: var(--mono); font-size: 12px; line-height: 1.8; }
.stack-line { word-break: break-all; }
.stack-line.primary { color: var(--bright); }
.stack-line.muted { color: var(--muted); }

/* Code block */
.code-block { background: #141414; border: 1px solid var(--border-subtle); border-radius: 3px;
    padding: 10px 12px; font-family: var(--mono); font-size: 12px; color: var(--text);
    overflow-x: auto; white-space: pre; line-height: 1.7; max-height: 200px; overflow-y: auto; }

/* Meta grid */
.meta-tbl { font-family: var(--mono); font-size: 11px; background: #141414;
    border: 1px solid var(--border-subtle); border-radius: 3px; padding: 8px;
    display: flex; flex-direction: column; gap: 5px; }
.meta-row { display: flex; justify-content: space-between; gap: 8px; }
.meta-k { color: var(--muted); flex-shrink: 0; }
.meta-v { color: var(--bright); text-align: right; word-break: break-all; }

/* Buttons */
button { cursor: pointer; }
button:focus-visible { outline: 1px solid #007fd4; outline-offset: -1px; }
.btn { display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px;
    border-radius: 3px; font-size: 12px; font-weight: 500; border: 1px solid var(--border);
    background: #2a2a2a; color: var(--bright); transition: background .1s; white-space: nowrap; }
.btn:hover { background: #333; }
.btn-primary { background: var(--blue); border-color: var(--blue); color: white; }
.btn-primary:hover { background: var(--blue-h); }

/* Action bar */
.act-bar { position: fixed; bottom: 0; left: 0; right: 0; z-index: 40;
    background: var(--surface); border-top: 1px solid var(--border);
    padding: 8px 16px; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }

/* Toast */
.toast { position: fixed; bottom: 54px; right: 14px; z-index: 50; background: #252526;
    border: 1px solid var(--border); color: var(--bright); padding: 5px 12px;
    border-radius: 3px; font-family: var(--mono); font-size: 11px; display: flex;
    align-items: center; gap: 6px; pointer-events: none; opacity: 0;
    transform: translateY(6px); transition: opacity .15s, transform .15s; }
.toast.show { opacity: 1; transform: translateY(0); }
.toast-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--accent); }
</style>
</head>
<body>

<header class="hdr">
    <div class="hdr-icon">&#x2388;</div>
    <div>
        <div class="hdr-name">CTRL+Z FOR BUGS</div>
        <div class="hdr-tag">"If you can't reproduce it, replay it."</div>
    </div>
    <div class="bug-badge">
        <span class="bug-badge-dot"></span>
        Bug Detected
    </div>
</header>

<main class="main">

    <!-- ERROR DIAGNOSTIC -->
    <section class="sec">
        <div class="err-top">
            <div class="err-left">
                <div class="err-icon">&#x2715;</div>
                <span class="err-report">Diagnostic Report &middot; Runtime Exception</span>
            </div>
            <div class="err-right">
                <span>Detected just now</span>
                <span>&middot;</span>
                ${hasLocation ? `<span class="loc-link" onclick="vscode.postMessage({ command: 'openLocation' })">${e(locStr)}</span>` : `<span>${e(locStr)}</span>`}
            </div>
        </div>
        <div class="err-body">
            <div class="err-headline">
                <span class="err-type">${e(error.name)}:</span>
                <span class="err-msg">${e(error.message)}</span>
            </div>
            <div class="stack-area">${stackHtml}</div>
        </div>
    </section>

    <!-- CODE CONTEXT -->
    ${surroundingCode ? `<section class="sec">
        <div class="sec-hdr">
            <div class="sec-lbl">
                <svg width="13" height="13" fill="none" stroke="var(--accent)" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4"/></svg>
                <span class="sec-title">Source Context</span>
            </div>
            <span class="sec-sub">${e(locFile)}${locLine ? `:${locLine}` : ''}${symbolName ? ` &middot; ${e(symbolName)}` : ''}</span>
        </div>
        <div class="sec-body">
            <div class="code-block">${e(surroundingCode)}</div>
        </div>
    </section>` : ''}

    <!-- GIT CONTEXT -->
    <section class="sec">
        <div class="sec-hdr">
            <div class="sec-lbl">
                <svg width="13" height="13" fill="none" stroke="var(--muted)" viewBox="0 0 24 24"><circle cx="18" cy="18" r="3" stroke-width="2"/><circle cx="6" cy="6" r="3" stroke-width="2"/><circle cx="6" cy="18" r="3" stroke-width="2"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M18 9a9 9 0 00-9 9M6 9V6"/></svg>
                <span class="sec-title">Git Context</span>
            </div>
            ${branch !== 'N/A' ? `<span class="sec-sub">${e(branch)}</span>` : ''}
        </div>
        <div class="sec-body">
            <div class="meta-tbl">
                <div class="meta-row"><span class="meta-k">Branch:</span><span class="meta-v">${e(branch)}</span></div>
                <div class="meta-row"><span class="meta-k">Commit:</span><span class="meta-v">${e(commit)}</span></div>
                <div class="meta-row"><span class="meta-k">Author:</span><span class="meta-v">${e(author)}</span></div>
                <div class="meta-row"><span class="meta-k">Message:</span><span class="meta-v">${e(commitMsg)}</span></div>
            </div>
        </div>
    </section>

    <!-- SOURCE LOCATION -->
    <section class="sec">
        <div class="sec-hdr">
            <div class="sec-lbl">
                <span class="sec-title">Source Location</span>
            </div>
            ${hasLocation ? `<button style="background:transparent;border:none;color:var(--accent);font-family:var(--mono);font-size:11px;cursor:pointer" onclick="vscode.postMessage({ command: 'openLocation' })">[ Open Location ]</button>` : ''}
        </div>
        <div class="sec-body">
            <div class="meta-tbl">
                <div class="meta-row"><span class="meta-k">File:</span><span class="meta-v">${e(locFile || 'N/A')}</span></div>
                <div class="meta-row"><span class="meta-k">Line:</span><span class="meta-v">${locLine || 'N/A'}</span></div>
                ${symbolName ? `<div class="meta-row"><span class="meta-k">Scope:</span><span class="meta-v">${e(symbolName)}</span></div>` : ''}
                <div class="meta-row"><span class="meta-k">Capsule:</span><span class="meta-v">${e(capsule.id ? capsule.id.substring(0, 8) : 'N/A')}</span></div>
            </div>
        </div>
    </section>

</main>

<footer class="act-bar">
    <button class="btn btn-primary" onclick="vscode.postMessage({ command: 'analyze' })">
        <svg width="13" height="13" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"/></svg>
        Analyze Error
    </button>
    ${hasLocation ? `<button class="btn" onclick="vscode.postMessage({ command: 'openLocation' })">
        <svg width="13" height="13" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"/></svg>
        Open Error Location
    </button>` : ''}
    <button class="btn" onclick="vscode.postMessage({ command: 'openReplay' })">
        <svg width="13" height="13" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
        Replay Bug
    </button>
    <button class="btn" onclick="vscode.postMessage({ command: 'viewCapsule' })">
        <svg width="13" height="13" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"/></svg>
        Inspect Capsule
    </button>
</footer>

<div class="toast" id="toast">
    <span class="toast-dot"></span>
    <span id="toastTxt">Action dispatched</span>
</div>

<script>
const vscode = acquireVsCodeApi();
function notify(msg) {
    const t = document.getElementById('toast');
    document.getElementById('toastTxt').textContent = msg;
    t.classList.add('show');
    setTimeout(() => t.classList.remove('show'), 2200);
}
</script>
</body>
</html>`;
    }
}
exports.BugReplayPanel = BugReplayPanel;
function e(str) {
    if (str === null || str === undefined) {
        return '';
    }
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
}
//# sourceMappingURL=bugReplayPanel.js.map
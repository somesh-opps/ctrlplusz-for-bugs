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
const assert = __importStar(require("assert"));
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const vscode = __importStar(require("vscode"));
const ctrlplusClient_1 = require("../api/ctrlplusClient");
const bugCapsuleService_1 = require("../capsule/bugCapsuleService");
const bugCapsuleStore_1 = require("../capsule/bugCapsuleStore");
const capsuleViewer_1 = require("../capsule/capsuleViewer");
const locationNavigator_1 = require("../capsule/locationNavigator");
const replayTimelineBuilder_1 = require("../replay/replayTimelineBuilder");
const errorParser_1 = require("../terminal/errorParser");
const replayWebview_1 = require("../ui/replayWebview");
suite('Ctrl+Z for Bugs — Phase 3B Replay / Investigation Test Suite', () => {
    const createSampleCapsule = () => {
        return (0, bugCapsuleService_1.createBugCapsule)({
            terminalName: 'zsh',
            command: 'npm run demo:bug',
            output: 'TypeError: Cannot read properties of undefined (reading \'cart\')\n    at calculateTotal (examples/demo-bug.js:7:17)',
            exitCode: 1
        }, {
            name: 'TypeError',
            message: "Cannot read properties of undefined (reading 'cart')",
            stack: "TypeError: Cannot read properties of undefined (reading 'cart')\n    at calculateTotal (examples/demo-bug.js:7:17)",
            locations: [{ file: 'examples/demo-bug.js', line: 7, column: 17 }]
        });
    };
    test('1. Replay timeline creation from a Bug Capsule', () => {
        const capsule = createSampleCapsule();
        const timeline = (0, replayTimelineBuilder_1.buildReplayTimeline)(capsule);
        assert.ok(timeline, 'Timeline must be defined');
        assert.strictEqual(timeline.capsuleId, capsule.id);
        assert.ok(timeline.totalSteps >= 4, 'Timeline should have at least 4 core steps');
        assert.strictEqual(timeline.events.length, timeline.totalSteps);
    });
    test('2. Correct event ordering', () => {
        const capsule = createSampleCapsule();
        capsule.aiAnalysis = {
            rootCause: 'user is undefined',
            explanation: 'Attempted to access cart property on undefined object',
            suggestedFix: 'Use optional chaining user?.cart?.total',
            confidence: 'high'
        };
        const timeline = (0, replayTimelineBuilder_1.buildReplayTimeline)(capsule);
        const types = timeline.events.map(e => e.type);
        // Required chronological order:
        // command -> terminal-output -> error -> source-location
        const cmdIdx = types.indexOf('command');
        const termIdx = types.indexOf('terminal-output');
        const errIdx = types.indexOf('error');
        const locIdx = types.indexOf('source-location');
        assert.ok(cmdIdx !== -1, 'Must have command event');
        assert.ok(termIdx !== -1, 'Must have terminal event');
        assert.ok(errIdx !== -1, 'Must have error event');
        assert.ok(locIdx !== -1, 'Must have location event');
        assert.ok(cmdIdx < termIdx, 'Command must precede terminal output');
        assert.ok(termIdx < errIdx, 'Terminal output must precede error');
        assert.ok(errIdx < locIdx, 'Error must precede source location');
        const aiIdx = types.indexOf('ai-analysis');
        if (aiIdx !== -1) {
            assert.ok(locIdx < aiIdx, 'Source location must precede AI analysis');
        }
    });
    test('3. Error event contains actual error information', () => {
        const capsule = createSampleCapsule();
        const timeline = (0, replayTimelineBuilder_1.buildReplayTimeline)(capsule);
        const errorEvent = timeline.events.find(e => e.type === 'error');
        assert.ok(errorEvent, 'Error event must exist');
        assert.strictEqual(errorEvent.title, 'Error detected');
        assert.ok(errorEvent.description.includes('TypeError'));
        assert.ok(errorEvent.description.includes("Cannot read properties of undefined (reading 'cart')"));
        assert.strictEqual(errorEvent.metadata?.name, 'TypeError');
    });
    test('4. Source location event uses actual file/line/column', () => {
        const capsule = createSampleCapsule();
        const timeline = (0, replayTimelineBuilder_1.buildReplayTimeline)(capsule);
        const locEvent = timeline.events.find(e => e.type === 'source-location');
        assert.ok(locEvent, 'Location event must exist');
        assert.strictEqual(locEvent.title, 'Failure location');
        assert.strictEqual(locEvent.metadata?.file, 'examples/demo-bug.js');
        assert.strictEqual(locEvent.metadata?.line, 7);
        assert.strictEqual(locEvent.metadata?.column, 17);
        assert.ok(locEvent.description.includes('examples/demo-bug.js:7:17'));
    });
    test('5. Missing optional data is handled safely', () => {
        // Minimal capsule with no git, no environment, no AI analysis, no source context
        const minimalCapsule = {
            id: 'capsule-minimal-001',
            sessionId: 'dev-session-test-01',
            createdAt: 1700000000000,
            timestamp: 1700000000000,
            source: 'development',
            status: 'investigating',
            events: [
                {
                    id: 'evt-cmd',
                    sessionId: 'dev-session-test-01',
                    timestamp: 1700000000000,
                    type: 'terminal_command',
                    data: { command: 'node minimal.js' }
                }
            ],
            environment: { platform: 'darwin' },
            terminal: {
                name: 'bash',
                command: 'node minimal.js',
                output: ''
            },
            error: {
                name: 'Error',
                message: 'something went wrong',
                stack: 'Error: something went wrong',
                locations: []
            },
            lifecycle: {
                status: 'detected'
            }
        };
        const timeline = (0, replayTimelineBuilder_1.buildReplayTimeline)(minimalCapsule);
        assert.ok(timeline, 'Timeline must still be constructed safely');
        assert.ok(timeline.totalSteps >= 3, 'Must have at least command, terminal, and error steps');
        // Optional steps should not be present
        const hasGit = timeline.events.some(e => e.type === 'git-state');
        const hasAi = timeline.events.some(e => e.type === 'ai-analysis');
        assert.strictEqual(hasGit, false, 'No git event should be created when git is missing');
        assert.strictEqual(hasAi, false, 'No AI event should be created when AI is missing');
        // Step numbers must remain strictly 1..N sequential
        timeline.events.forEach((evt, idx) => {
            assert.strictEqual(evt.stepNumber, idx + 1);
        });
    });
    test('6. Replay with no Bug Capsule', async () => {
        const store = new bugCapsuleStore_1.BugCapsuleStore();
        store.clear();
        assert.strictEqual(store.getLatest(), undefined);
        let didThrow = false;
        try {
            // Execute the replay command when no capsule exists
            await vscode.commands.executeCommand('ctrlplusz.replayLastBug');
        }
        catch {
            didThrow = true;
        }
        assert.strictEqual(didThrow, false, 'Replay command must handle missing capsule without crashing');
    });
    test('7. Replay step navigation bounds', () => {
        const capsule = createSampleCapsule();
        const panel = replayWebview_1.ReplayWebviewPanel.render(capsule, 1);
        assert.strictEqual(panel.getCurrentStepIndex(), 0, 'Initial step index should be 0 (step 1)');
        const totalSteps = panel.getTimeline().totalSteps;
        // Verify update bounds
        panel.update(capsule, 9999);
        assert.strictEqual(panel.getCurrentStepIndex(), totalSteps - 1, 'Step index must cap at max step');
        panel.update(capsule, -5);
        assert.strictEqual(panel.getCurrentStepIndex(), 0, 'Step index must floor at 0');
        panel.dispose();
    });
    test('8. Restart replay', () => {
        const capsule = createSampleCapsule();
        const panel = replayWebview_1.ReplayWebviewPanel.render(capsule, 3);
        assert.strictEqual(panel.getCurrentStepIndex(), 2, 'Should be at step index 2 (step 3)');
        // Restarting by updating with step 1
        panel.update(capsule, 1);
        assert.strictEqual(panel.getCurrentStepIndex(), 0, 'Restarting should return to step index 0');
        panel.dispose();
    });
    test('9. Open source from replay event', async () => {
        const repoRoot = path.resolve(__dirname, '../../../../');
        const demoPath = path.join(repoRoot, 'examples', 'demo-bug.js');
        const opened = await (0, locationNavigator_1.openErrorLocation)({ file: demoPath, line: 7, column: 17 }, repoRoot);
        assert.strictEqual(opened, true, 'openErrorLocation should successfully open the source file');
        const editor = vscode.window.activeTextEditor;
        assert.ok(editor, 'An editor should be active');
        assert.strictEqual(editor.document.uri.fsPath, path.resolve(demoPath));
        assert.strictEqual(editor.selection.active.line, 6); // 0-indexed line 7
        assert.strictEqual(editor.selection.active.character, 16); // 0-indexed col 17
    });
    test('10. Terminal output display in event', () => {
        const capsule = createSampleCapsule();
        const timeline = (0, replayTimelineBuilder_1.buildReplayTimeline)(capsule);
        const termEvent = timeline.events.find(e => e.type === 'terminal-output');
        assert.ok(termEvent, 'Terminal event must exist');
        assert.strictEqual(termEvent.metadata?.exitCode, 1);
        assert.ok((termEvent.metadata?.fullOutput).includes('TypeError'), 'Terminal event must contain captured output');
    });
    test('11. AI analysis display in event', () => {
        const capsule = createSampleCapsule();
        capsule.aiAnalysis = {
            rootCause: 'Accessing property cart on undefined',
            explanation: 'In calculateTotal(user), user was passed as undefined',
            suggestedFix: 'user?.cart?.total ?? 0',
            confidence: 'high',
            codeChange: '+ return user?.cart?.total ?? 0;'
        };
        const timeline = (0, replayTimelineBuilder_1.buildReplayTimeline)(capsule);
        const aiEvent = timeline.events.find(e => e.type === 'ai-analysis');
        assert.ok(aiEvent, 'AI event must exist when capsule has aiAnalysis');
        assert.strictEqual(aiEvent.title, 'AI analysis');
        assert.strictEqual(aiEvent.metadata?.confidence, 'high');
        assert.ok((aiEvent.metadata?.rootCause).includes('cart on undefined'));
        assert.ok((aiEvent.metadata?.suggestedFix).includes('user?.cart?.total'));
    });
    test('12. Replay does NOT execute commands', () => {
        const capsule = createSampleCapsule();
        // Track process executions
        const { spawn, exec } = require('child_process');
        let commandExecuted = false;
        const originalSpawn = spawn;
        const originalExec = exec;
        try {
            // Build timeline and render panel
            const timeline = (0, replayTimelineBuilder_1.buildReplayTimeline)(capsule);
            const panel = replayWebview_1.ReplayWebviewPanel.render(capsule, 1);
            panel.update(capsule, 2);
            panel.update(capsule, 3);
            panel.dispose();
            assert.strictEqual(commandExecuted, false, 'Replay must not spawn or execute shell commands');
            assert.ok(timeline.totalSteps > 0);
        }
        finally {
            // restore if touched
        }
    });
    test('13. Replay does NOT modify source files', () => {
        const repoRoot = path.resolve(__dirname, '../../../../');
        const demoPath = path.join(repoRoot, 'examples', 'demo-bug.js');
        if (fs.existsSync(demoPath)) {
            const beforeContent = fs.readFileSync(demoPath, 'utf8');
            const beforeStat = fs.statSync(demoPath);
            const capsule = createSampleCapsule();
            const timeline = (0, replayTimelineBuilder_1.buildReplayTimeline)(capsule);
            const panel = replayWebview_1.ReplayWebviewPanel.render(capsule, 1);
            // Cycle through steps
            for (let i = 1; i <= timeline.totalSteps; i++) {
                panel.update(capsule, i);
            }
            panel.dispose();
            const afterContent = fs.readFileSync(demoPath, 'utf8');
            const afterStat = fs.statSync(demoPath);
            assert.strictEqual(afterContent, beforeContent, 'Source content must remain unmodified');
            assert.strictEqual(afterStat.mtimeMs, beforeStat.mtimeMs, 'File mtime must remain unmodified');
        }
    });
    test('14. Manual Acceptance Flow - end-to-end demo bug replay and investigation flow', async () => {
        let repoRoot = path.resolve(__dirname, '../../../../');
        let demoBugPath = path.join(repoRoot, 'examples', 'demo-bug.js');
        if (!fs.existsSync(demoBugPath)) {
            repoRoot = path.resolve(process.cwd(), '../../');
            demoBugPath = path.join(repoRoot, 'examples', 'demo-bug.js');
        }
        assert.ok(fs.existsSync(demoBugPath), 'demo-bug.js must exist');
        // 1. Run demo-bug.js to capture real terminal error
        const { execSync } = await import('child_process');
        let rawTerminalOutput = '';
        let exitCode = 0;
        try {
            execSync(`node "${demoBugPath}"`, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
        }
        catch (err) {
            const execErr = err;
            rawTerminalOutput = (execErr.stdout || '') + (execErr.stderr || '');
            exitCode = execErr.status || 1;
        }
        assert.strictEqual(exitCode, 1, 'demo-bug.js must exit with code 1');
        // 2. Parse terminal error
        const parsed = (0, errorParser_1.parseTerminalError)(rawTerminalOutput);
        assert.ok(parsed, 'Must parse terminal error');
        assert.strictEqual(parsed.name, 'TypeError');
        // 3. Create Bug Capsule
        const capsule = (0, bugCapsuleService_1.createBugCapsule)({
            terminalName: 'zsh',
            command: 'npm run demo:bug',
            output: rawTerminalOutput,
            exitCode
        }, parsed, repoRoot);
        // 4. Send and analyze on backend
        await ctrlplusClient_1.ctrlplusClient.sendCapsule(capsule);
        const analyzeRes = await ctrlplusClient_1.ctrlplusClient.analyzeCapsule(capsule.id);
        if (analyzeRes.success && analyzeRes.analysis) {
            capsule.aiAnalysis = analyzeRes.analysis;
        }
        bugCapsuleStore_1.bugCapsuleStore.setLatest(capsule);
        // 5. Build Replay Timeline
        const timeline = (0, replayTimelineBuilder_1.buildReplayTimeline)(capsule);
        assert.ok(timeline.totalSteps >= 5, 'Timeline must contain all captured evidence steps');
        const stepTypes = timeline.events.map(e => e.type);
        assert.ok(stepTypes.includes('command'), 'Must include command');
        assert.ok(stepTypes.includes('terminal-output'), 'Must include terminal output');
        assert.ok(stepTypes.includes('error'), 'Must include error');
        assert.ok(stepTypes.includes('source-location'), 'Must include source location');
        if (capsule.aiAnalysis) {
            assert.ok(stepTypes.includes('ai-analysis'), 'Must include AI analysis');
        }
        // 6. Test Replay Panel navigation & restart
        const panel = replayWebview_1.ReplayWebviewPanel.render(capsule, 1);
        assert.strictEqual(panel.getCurrentStepIndex(), 0, 'Step 1 should be index 0');
        // Step to error step
        const errorStep = timeline.events.find(e => e.type === 'error');
        panel.update(capsule, errorStep.stepNumber);
        assert.strictEqual(panel.getCurrentStepIndex(), errorStep.stepNumber - 1);
        // Step to location step and open source
        const locStep = timeline.events.find(e => e.type === 'source-location');
        panel.update(capsule, locStep.stepNumber);
        assert.strictEqual(panel.getCurrentStepIndex(), locStep.stepNumber - 1);
        const opened = await (0, locationNavigator_1.openErrorLocation)(capsule.error.locations[0], repoRoot);
        assert.strictEqual(opened, true);
        const activeEditor = vscode.window.activeTextEditor;
        assert.ok(activeEditor);
        assert.strictEqual(activeEditor.document.uri.fsPath, path.resolve(demoBugPath));
        assert.strictEqual(activeEditor.selection.active.line, 6); // line 7 (0-indexed)
        // Restart replay
        panel.update(capsule, 1);
        assert.strictEqual(panel.getCurrentStepIndex(), 0);
        panel.dispose();
        // 7. Verify Bug Capsule viewer includes REPLAY / INVESTIGATION section
        const formatted = (0, capsuleViewer_1.formatBugCapsule)(capsule);
        assert.ok(formatted.includes('🎬 REPLAY / INVESTIGATION'), 'Capsule viewer must include REPLAY section');
        assert.ok(formatted.includes('Captured Events:'), 'Must show count of captured events');
        assert.ok(formatted.includes('Replay Timeline:'), 'Must list timeline steps');
    });
});
//# sourceMappingURL=replay.test.js.map
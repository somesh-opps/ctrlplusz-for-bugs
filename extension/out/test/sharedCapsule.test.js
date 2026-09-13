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
const http = __importStar(require("http"));
const vscode = __importStar(require("vscode"));
const ctrlplusClient_1 = require("../api/ctrlplusClient");
const bugCapsuleService_1 = require("../capsule/bugCapsuleService");
const capsuleViewer_1 = require("../capsule/capsuleViewer");
const replayTimelineBuilder_1 = require("../replay/replayTimelineBuilder");
const sessionService_1 = require("../session/sessionService");
suite('Phase 3D — Shared Bug Capsule Integration Test Suite', () => {
    test('1. Shared BugCapsule compatibility - conforms to shared contract', () => {
        const terminalDetails = {
            terminalName: 'zsh',
            command: 'node app.js',
            output: 'TypeError: Cannot read properties of undefined\n    at Object.<anonymous> (/app/index.js:10:5)',
            exitCode: 1
        };
        const capsule = (0, bugCapsuleService_1.createBugCapsule)(terminalDetails, {
            name: 'TypeError',
            message: 'Cannot read properties of undefined',
            stack: terminalDetails.output,
            locations: [{ file: '/app/index.js', line: 10, column: 5 }]
        });
        // Verify required contract fields
        assert.ok(capsule.id && typeof capsule.id === 'string', 'Capsule must have valid id');
        assert.ok(capsule.sessionId && typeof capsule.sessionId === 'string', 'Capsule must have valid sessionId');
        assert.strictEqual(typeof capsule.timestamp, 'number', 'Capsule must have numeric timestamp');
        assert.strictEqual(capsule.source, 'development', 'Capsule source must be "development"');
        assert.strictEqual(capsule.status, 'investigating', 'Capsule status must be "investigating"');
        // Verify error object
        assert.ok(capsule.error && typeof capsule.error === 'object', 'Error must be an object');
        assert.strictEqual(capsule.error.name, 'TypeError');
        assert.strictEqual(capsule.error.message, 'Cannot read properties of undefined');
        assert.ok(capsule.error.locations && capsule.error.locations.length > 0);
        // Verify environment info
        assert.ok(capsule.environment && typeof capsule.environment === 'object', 'Environment must be an object');
        assert.ok(capsule.environment.platform, 'Environment must have platform');
        // Verify optional / null semantics
        assert.strictEqual(capsule.ai, null, 'Unanalyzed capsule ai must be null');
        assert.strictEqual(capsule.state, null, 'Extension capsule state must be null (not fabricated)');
        assert.strictEqual(capsule.network, null, 'Extension capsule network must be null (not fabricated)');
    });
    test('2. source = "development" requirement', () => {
        const capsule = (0, bugCapsuleService_1.createBugCapsule)({
            terminalName: 'bash',
            command: 'npm run test',
            output: 'Error: failed'
        });
        assert.strictEqual(capsule.source, 'development');
    });
    test('3. Local stable sessionId generation', () => {
        (0, sessionService_1.resetDevelopmentSessionId)();
        const session1 = (0, sessionService_1.getDevelopmentSessionId)();
        assert.ok(session1.startsWith('dev-session-'), 'Session ID should start with dev-session-');
        const session2 = (0, sessionService_1.getDevelopmentSessionId)();
        assert.strictEqual(session1, session2, 'Session ID must remain stable across calls within the session');
        const capA = (0, bugCapsuleService_1.createBugCapsule)({ terminalName: 'zsh', command: 'cmd1', output: 'err' });
        const capB = (0, bugCapsuleService_1.createBugCapsule)({ terminalName: 'zsh', command: 'cmd2', output: 'err' });
        assert.strictEqual(capA.sessionId, session1);
        assert.strictEqual(capB.sessionId, session1);
    });
    test('4. BugEvent structure conforms to shared schema', () => {
        const terminalDetails = {
            terminalName: 'test-term',
            command: 'python script.py',
            output: 'ZeroDivisionError: division by zero',
            exitCode: 2
        };
        const capsule = (0, bugCapsuleService_1.createBugCapsule)(terminalDetails);
        assert.ok(Array.isArray(capsule.events), 'Capsule must contain events array');
        assert.ok(capsule.events.length >= 3, 'Must contain command, output, and error events');
        const allowedTypes = [
            'terminal_command',
            'terminal_output',
            'error',
            'source_context',
            'git_state',
            'environment',
            'ai_analysis',
            'user_action',
            'console',
            'network',
            'custom'
        ];
        for (const evt of capsule.events) {
            assert.ok(evt.id && typeof evt.id === 'string', 'Event id must be non-empty string');
            assert.strictEqual(evt.sessionId, capsule.sessionId, 'Event sessionId must match capsule sessionId');
            assert.strictEqual(typeof evt.timestamp, 'number', 'Event timestamp must be numeric');
            assert.ok(allowedTypes.includes(evt.type), `Event type "${evt.type}" must be in shared taxonomy`);
            assert.ok(evt.data && typeof evt.data === 'object', 'Event data must be an object');
        }
        // Verify specific events
        const cmdEvt = capsule.events.find(e => e.type === 'terminal_command');
        assert.ok(cmdEvt);
        assert.strictEqual(cmdEvt.data.command, 'python script.py');
        const outEvt = capsule.events.find(e => e.type === 'terminal_output');
        assert.ok(outEvt);
        assert.strictEqual(outEvt.data.exitCode, 2);
        const errEvt = capsule.events.find(e => e.type === 'error');
        assert.ok(errEvt);
    });
    test('5. POST /api/capsules request formatting and x-api-key header', async () => {
        let receivedPath = '';
        let receivedMethod = '';
        let receivedApiKey = '';
        let receivedContentType = '';
        let receivedBody = null;
        const server = http.createServer((req, res) => {
            receivedPath = req.url || '';
            receivedMethod = req.method || '';
            receivedApiKey = req.headers['x-api-key'] || '';
            receivedContentType = req.headers['content-type'] || '';
            let body = '';
            req.on('data', chunk => { body += chunk; });
            req.on('end', () => {
                receivedBody = JSON.parse(body || '{}');
                res.writeHead(201, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ success: true, id: receivedBody?.id }));
            });
        });
        await new Promise(resolve => server.listen(0, resolve));
        const port = server.address().port;
        // Configure test client
        const testClient = new ctrlplusClient_1.ctrlplusClient.constructor();
        testClient.getBaseUrl = () => `http://127.0.0.1:${port}`;
        testClient.getApiKey = () => 'test-dev-key-xyz';
        const sampleCapsule = (0, bugCapsuleService_1.createBugCapsule)({
            terminalName: 'zsh',
            command: 'node test.js',
            output: 'Error: crash'
        });
        try {
            const sendResult = await testClient.sendCapsule(sampleCapsule);
            assert.strictEqual(sendResult.success, true);
            assert.strictEqual(sendResult.id, sampleCapsule.id);
            assert.strictEqual(receivedMethod, 'POST');
            assert.strictEqual(receivedPath, '/api/capsules');
            assert.strictEqual(receivedContentType, 'application/json');
            assert.strictEqual(receivedApiKey, 'test-dev-key-xyz');
            const body = receivedBody;
            assert.strictEqual(body?.id, sampleCapsule.id);
            assert.strictEqual(body?.source, 'development');
            assert.strictEqual(body?.sessionId, sampleCapsule.sessionId);
        }
        finally {
            await new Promise(resolve => server.close(() => resolve()));
        }
    });
    test('6. API failure handling - handles server error gracefully', async () => {
        const server = http.createServer((_req, res) => {
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: false, error: 'Internal server error' }));
        });
        await new Promise(resolve => server.listen(0, resolve));
        const port = server.address().port;
        const testClient = new ctrlplusClient_1.ctrlplusClient.constructor();
        testClient.getBaseUrl = () => `http://127.0.0.1:${port}`;
        const sampleCapsule = (0, bugCapsuleService_1.createBugCapsule)({
            terminalName: 'zsh',
            command: 'node test.js',
            output: 'Error: crash'
        });
        try {
            const sendResult = await testClient.sendCapsule(sampleCapsule);
            assert.strictEqual(sendResult.success, false);
            assert.ok(sendResult.error?.includes('500'), 'Error must report HTTP 500');
        }
        finally {
            await new Promise(resolve => server.close(() => resolve()));
        }
    });
    test('7. No hardcoded secrets in extension configuration', () => {
        const config = vscode.workspace.getConfiguration('ctrlplusz');
        const configuredKey = config.get('apiKey', '');
        // Must not contain any default hardcoded tokens
        assert.ok(!configuredKey.includes('sk-') && !configuredKey.includes('AIza'), 'API key must not contain hardcoded secret tokens');
    });
    test('8. Existing features still working with shared BugCapsule', () => {
        const capsule = (0, bugCapsuleService_1.createBugCapsule)({
            terminalName: 'zsh',
            command: 'node demo.js',
            output: 'TypeError: boom',
            exitCode: 1
        }, {
            name: 'TypeError',
            message: 'boom',
            stack: 'TypeError: boom',
            locations: [{ file: 'demo.js', line: 5, column: 10 }]
        });
        // Verify replay timeline construction
        const timeline = (0, replayTimelineBuilder_1.buildReplayTimeline)(capsule);
        assert.ok(timeline);
        assert.ok(timeline.totalSteps >= 3);
        assert.strictEqual(timeline.capsuleId, capsule.id);
        // Verify capsule viewer formatting
        const formatted = (0, capsuleViewer_1.formatBugCapsule)(capsule);
        assert.ok(formatted.includes('CTRL+Z FOR BUGS'));
        assert.ok(formatted.includes(capsule.sessionId));
        assert.ok(formatted.includes('TypeError: boom'));
        assert.ok(formatted.includes('REPLAY / INVESTIGATION'));
    });
});
//# sourceMappingURL=sharedCapsule.test.js.map
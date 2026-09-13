import * as assert from 'assert';
import * as http from 'http';
import * as vscode from 'vscode';
import { ctrlplusClient } from '../api/ctrlplusClient';
import { createBugCapsule } from '../capsule/bugCapsuleService';
import { formatBugCapsule } from '../capsule/capsuleViewer';
import { buildReplayTimeline } from '../replay/replayTimelineBuilder';
import { getDevelopmentSessionId, resetDevelopmentSessionId } from '../session/sessionService';
import { BugCapsule, BugEvent, BugEventType } from '../models/bugCapsule';

suite('Phase 3D — Shared Bug Capsule Integration Test Suite', () => {

    test('1. Shared BugCapsule compatibility - conforms to shared contract', () => {
        const terminalDetails = {
            terminalName: 'zsh',
            command: 'node app.js',
            output: 'TypeError: Cannot read properties of undefined\n    at Object.<anonymous> (/app/index.js:10:5)',
            exitCode: 1
        };

        const capsule: BugCapsule = createBugCapsule(terminalDetails, {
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
        const capsule = createBugCapsule({
            terminalName: 'bash',
            command: 'npm run test',
            output: 'Error: failed'
        });

        assert.strictEqual(capsule.source, 'development');
    });

    test('3. Local stable sessionId generation', () => {
        resetDevelopmentSessionId();
        const session1 = getDevelopmentSessionId();
        assert.ok(session1.startsWith('dev-session-'), 'Session ID should start with dev-session-');

        const session2 = getDevelopmentSessionId();
        assert.strictEqual(session1, session2, 'Session ID must remain stable across calls within the session');

        const capA = createBugCapsule({ terminalName: 'zsh', command: 'cmd1', output: 'err' });
        const capB = createBugCapsule({ terminalName: 'zsh', command: 'cmd2', output: 'err' });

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

        const capsule = createBugCapsule(terminalDetails);

        assert.ok(Array.isArray(capsule.events), 'Capsule must contain events array');
        assert.ok(capsule.events.length >= 3, 'Must contain command, output, and error events');

        const allowedTypes: BugEventType[] = [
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
            assert.ok(allowedTypes.includes(evt.type as BugEventType), `Event type "${evt.type}" must be in shared taxonomy`);
            assert.ok(evt.data && typeof evt.data === 'object', 'Event data must be an object');
        }

        // Verify specific events
        const cmdEvt = capsule.events.find(e => e.type === 'terminal_command');
        assert.ok(cmdEvt);
        assert.strictEqual((cmdEvt.data as { command: string }).command, 'python script.py');

        const outEvt = capsule.events.find(e => e.type === 'terminal_output');
        assert.ok(outEvt);
        assert.strictEqual((outEvt.data as { exitCode: number }).exitCode, 2);

        const errEvt = capsule.events.find(e => e.type === 'error');
        assert.ok(errEvt);
    });

    test('5. POST /api/capsules request formatting and x-api-key header', async () => {
        let receivedPath = '';
        let receivedMethod = '';
        let receivedApiKey = '';
        let receivedContentType = '';
        let receivedBody: Record<string, unknown> | null = null;

        const server = http.createServer((req, res) => {
            receivedPath = req.url || '';
            receivedMethod = req.method || '';
            receivedApiKey = (req.headers['x-api-key'] as string) || '';
            receivedContentType = (req.headers['content-type'] as string) || '';

            let body = '';
            req.on('data', chunk => { body += chunk; });
            req.on('end', () => {
                receivedBody = JSON.parse(body || '{}');
                res.writeHead(201, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ success: true, id: (receivedBody as { id?: string })?.id }));
            });
        });

        await new Promise<void>(resolve => server.listen(0, resolve));
        const port = (server.address() as { port: number }).port;

        // Configure test client
        const testClient = new (ctrlplusClient.constructor as new () => typeof ctrlplusClient)();
        (testClient as unknown as { getBaseUrl: () => string }).getBaseUrl = () => `http://127.0.0.1:${port}`;
        (testClient as unknown as { getApiKey: () => string }).getApiKey = () => 'test-dev-key-xyz';

        const sampleCapsule = createBugCapsule({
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
            const body = receivedBody as Record<string, unknown> | null;
            assert.strictEqual(body?.id, sampleCapsule.id);
            assert.strictEqual(body?.source, 'development');
            assert.strictEqual(body?.sessionId, sampleCapsule.sessionId);
        } finally {
            await new Promise<void>(resolve => server.close(() => resolve()));
        }
    });

    test('6. API failure handling - handles server error gracefully', async () => {
        const server = http.createServer((_req, res) => {
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: false, error: 'Internal server error' }));
        });

        await new Promise<void>(resolve => server.listen(0, resolve));
        const port = (server.address() as { port: number }).port;

        const testClient = new (ctrlplusClient.constructor as new () => typeof ctrlplusClient)();
        (testClient as unknown as { getBaseUrl: () => string }).getBaseUrl = () => `http://127.0.0.1:${port}`;

        const sampleCapsule = createBugCapsule({
            terminalName: 'zsh',
            command: 'node test.js',
            output: 'Error: crash'
        });

        try {
            const sendResult = await testClient.sendCapsule(sampleCapsule);
            assert.strictEqual(sendResult.success, false);
            assert.ok(sendResult.error?.includes('500'), 'Error must report HTTP 500');
        } finally {
            await new Promise<void>(resolve => server.close(() => resolve()));
        }
    });

    test('7. No hardcoded secrets in extension configuration', () => {
        const config = vscode.workspace.getConfiguration('ctrlplusz');
        const configuredKey = config.get<string>('apiKey', '');
        // Must not contain any default hardcoded tokens
        assert.ok(
            !configuredKey.includes('sk-') && !configuredKey.includes('AIza'),
            'API key must not contain hardcoded secret tokens'
        );
    });

    test('8. Existing features still working with shared BugCapsule', () => {
        const capsule = createBugCapsule(
            {
                terminalName: 'zsh',
                command: 'node demo.js',
                output: 'TypeError: boom',
                exitCode: 1
            },
            {
                name: 'TypeError',
                message: 'boom',
                stack: 'TypeError: boom',
                locations: [{ file: 'demo.js', line: 5, column: 10 }]
            }
        );

        // Verify replay timeline construction
        const timeline = buildReplayTimeline(capsule);
        assert.ok(timeline);
        assert.ok(timeline.totalSteps >= 3);
        assert.strictEqual(timeline.capsuleId, capsule.id);

        // Verify capsule viewer formatting
        const formatted = formatBugCapsule(capsule);
        assert.ok(formatted.includes('CTRL+Z FOR BUGS'));
        assert.ok(formatted.includes(capsule.sessionId));
        assert.ok(formatted.includes('TypeError: boom'));
        assert.ok(formatted.includes('REPLAY / INVESTIGATION'));
    });
});

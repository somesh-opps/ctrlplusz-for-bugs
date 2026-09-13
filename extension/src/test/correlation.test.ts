import * as assert from 'assert';
import * as http from 'http';
import * as vscode from 'vscode';
import { ctrlplusClient, CorrelationItem } from '../api/ctrlplusClient';
import { createBugCapsule } from '../capsule/bugCapsuleService';
import { formatBugCapsule } from '../capsule/capsuleViewer';
import { BugCapsule } from '../models/bugCapsule';

suite('Phase 6 — Dev ↔ Production Bug Correlation Extension Test Suite', () => {

    const sampleTerminal = {
        terminalName: 'zsh',
        command: 'npm run demo:bug',
        output: 'TypeError: Cannot read properties of undefined (reading cart)\n    at calculateTotal (checkout.js:7:17)',
        exitCode: 1
    };

    const baseCapsule: BugCapsule = createBugCapsule(sampleTerminal, {
        name: 'TypeError',
        message: 'Cannot read properties of undefined (reading cart)',
        stack: sampleTerminal.output,
        locations: [{ file: 'checkout.js', line: 7, column: 17 }]
    });

    test('1. formatBugCapsule formats Dev ↔ Prod correlation section when correlations present', () => {
        const correlations: CorrelationItem[] = [
            {
                capsuleId: 'prod-checkout-err-99',
                source: 'production',
                score: 88,
                confidence: 'high',
                reasons: [
                    'Same error type: TypeError',
                    'Same API endpoint: POST /api/checkout',
                    'Matching source file: checkout.js'
                ]
            }
        ];

        const text = formatBugCapsule(baseCapsule, correlations);
        assert.ok(text.includes('DEV ↔ PRODUCTION CORRELATIONS'), 'Must contain correlation header');
        assert.ok(text.includes('prod-checkout-err-99'), 'Must contain correlated capsule ID');
        assert.ok(text.includes('PRODUCTION'), 'Must contain target source');
        assert.ok(text.includes('HIGH (88%)'), 'Must contain confidence and score');
        assert.ok(text.includes('Same error type: TypeError'), 'Must contain reason 1');
        assert.ok(text.includes('Same API endpoint: POST /api/checkout'), 'Must contain reason 2');
        assert.ok(text.includes('Matching source file: checkout.js'), 'Must contain reason 3');
    });

    test('2. formatBugCapsule handles absence of correlations without error or empty section', () => {
        const text = formatBugCapsule(baseCapsule);
        assert.ok(!text.includes('DEV ↔ PRODUCTION CORRELATIONS'), 'Should not show correlation header if none');
        assert.ok(text.includes('📦 BUG'));
        assert.ok(text.includes('🔴 ERROR'));
        assert.ok(text.includes('🎬 REPLAY / INVESTIGATION'));
    });

    test('3. ctrlplusClient.getCorrelations queries correlation API endpoint', async () => {
        const mockCorrelationResponse = {
            capsuleId: 'test-capsule-123',
            correlations: [
                {
                    capsuleId: 'prod-capsule-456',
                    source: 'production',
                    score: 92,
                    confidence: 'high',
                    reasons: ['Same error type: TypeError', 'Matching source file: checkout.js']
                }
            ]
        };

        const server = http.createServer((req, res) => {
            if (req.url?.includes('/api/capsules/test-capsule-123/correlations')) {
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify(mockCorrelationResponse));
            } else {
                res.writeHead(404);
                res.end();
            }
        });

        await new Promise<void>(resolve => server.listen(0, resolve));
        const port = (server.address() as { port: number }).port;

        const config = vscode.workspace.getConfiguration('ctrlplusz');
        await config.update('backendUrl', `http://localhost:${port}`, vscode.ConfigurationTarget.Global);

        try {
            const result = await ctrlplusClient.getCorrelations('test-capsule-123');
            assert.strictEqual(result.capsuleId, 'test-capsule-123');
            assert.strictEqual(result.correlations.length, 1);
            assert.strictEqual(result.correlations[0].capsuleId, 'prod-capsule-456');
            assert.strictEqual(result.correlations[0].score, 92);
            assert.strictEqual(result.correlations[0].confidence, 'high');
            assert.strictEqual(result.correlations[0].reasons.length, 2);
        } finally {
            await new Promise<void>(resolve => server.close(() => resolve()));
            await config.update('backendUrl', 'http://localhost:8000', vscode.ConfigurationTarget.Global);
        }
    });

    test('4. ctrlplusClient.getCorrelations handles backend 404/offline gracefully', async () => {
        const config = vscode.workspace.getConfiguration('ctrlplusz');
        // Point to a port where nothing is listening
        await config.update('backendUrl', 'http://localhost:59999', vscode.ConfigurationTarget.Global);

        try {
            const result = await ctrlplusClient.getCorrelations('any-capsule-id');
            assert.strictEqual(result.capsuleId, 'any-capsule-id');
            assert.deepStrictEqual(result.correlations, []);
        } finally {
            await config.update('backendUrl', 'http://localhost:8000', vscode.ConfigurationTarget.Global);
        }
    });

    test('5. findCorrelations command is registered in VS Code', async () => {
        const commands = await vscode.commands.getCommands(true);
        assert.ok(
            commands.includes('ctrlplusz.findCorrelations'),
            'ctrlplusz.findCorrelations command must be registered'
        );
    });
});

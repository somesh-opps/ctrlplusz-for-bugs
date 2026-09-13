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
suite('Phase 6 — Dev ↔ Production Bug Correlation Extension Test Suite', () => {
    const sampleTerminal = {
        terminalName: 'zsh',
        command: 'npm run demo:bug',
        output: 'TypeError: Cannot read properties of undefined (reading cart)\n    at calculateTotal (checkout.js:7:17)',
        exitCode: 1
    };
    const baseCapsule = (0, bugCapsuleService_1.createBugCapsule)(sampleTerminal, {
        name: 'TypeError',
        message: 'Cannot read properties of undefined (reading cart)',
        stack: sampleTerminal.output,
        locations: [{ file: 'checkout.js', line: 7, column: 17 }]
    });
    test('1. formatBugCapsule formats Dev ↔ Prod correlation section when correlations present', () => {
        const correlations = [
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
        const text = (0, capsuleViewer_1.formatBugCapsule)(baseCapsule, correlations);
        assert.ok(text.includes('DEV ↔ PRODUCTION CORRELATIONS'), 'Must contain correlation header');
        assert.ok(text.includes('prod-checkout-err-99'), 'Must contain correlated capsule ID');
        assert.ok(text.includes('PRODUCTION'), 'Must contain target source');
        assert.ok(text.includes('HIGH (88%)'), 'Must contain confidence and score');
        assert.ok(text.includes('Same error type: TypeError'), 'Must contain reason 1');
        assert.ok(text.includes('Same API endpoint: POST /api/checkout'), 'Must contain reason 2');
        assert.ok(text.includes('Matching source file: checkout.js'), 'Must contain reason 3');
    });
    test('2. formatBugCapsule handles absence of correlations without error or empty section', () => {
        const text = (0, capsuleViewer_1.formatBugCapsule)(baseCapsule);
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
            }
            else {
                res.writeHead(404);
                res.end();
            }
        });
        await new Promise(resolve => server.listen(0, resolve));
        const port = server.address().port;
        const config = vscode.workspace.getConfiguration('ctrlplusz');
        await config.update('backendUrl', `http://localhost:${port}`, vscode.ConfigurationTarget.Global);
        try {
            const result = await ctrlplusClient_1.ctrlplusClient.getCorrelations('test-capsule-123');
            assert.strictEqual(result.capsuleId, 'test-capsule-123');
            assert.strictEqual(result.correlations.length, 1);
            assert.strictEqual(result.correlations[0].capsuleId, 'prod-capsule-456');
            assert.strictEqual(result.correlations[0].score, 92);
            assert.strictEqual(result.correlations[0].confidence, 'high');
            assert.strictEqual(result.correlations[0].reasons.length, 2);
        }
        finally {
            await new Promise(resolve => server.close(() => resolve()));
            await config.update('backendUrl', 'http://localhost:8000', vscode.ConfigurationTarget.Global);
        }
    });
    test('4. ctrlplusClient.getCorrelations handles backend 404/offline gracefully', async () => {
        const config = vscode.workspace.getConfiguration('ctrlplusz');
        // Point to a port where nothing is listening
        await config.update('backendUrl', 'http://localhost:59999', vscode.ConfigurationTarget.Global);
        try {
            const result = await ctrlplusClient_1.ctrlplusClient.getCorrelations('any-capsule-id');
            assert.strictEqual(result.capsuleId, 'any-capsule-id');
            assert.deepStrictEqual(result.correlations, []);
        }
        finally {
            await config.update('backendUrl', 'http://localhost:8000', vscode.ConfigurationTarget.Global);
        }
    });
    test('5. findCorrelations command is registered in VS Code', async () => {
        const commands = await vscode.commands.getCommands(true);
        assert.ok(commands.includes('ctrlplusz.findCorrelations'), 'ctrlplusz.findCorrelations command must be registered');
    });
});
//# sourceMappingURL=correlation.test.js.map
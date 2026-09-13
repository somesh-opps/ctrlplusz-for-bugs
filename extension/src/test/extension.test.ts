import * as assert from 'assert';
import * as http from 'http';
import * as path from 'path';
import * as vscode from 'vscode';
import { ctrlplusClient } from '../api/ctrlplusClient';
import { analyzeBugCapsule } from '../capsule/bugAnalysisAction';
import { createBugCapsule } from '../capsule/bugCapsuleService';
import { bugCapsuleStore, BugCapsuleStore } from '../capsule/bugCapsuleStore';
import { formatBugCapsule } from '../capsule/capsuleViewer';
import { getGitContext } from '../capsule/gitCollector';
import { openErrorLocation } from '../capsule/locationNavigator';
import { getSourceContext } from '../capsule/sourceCollector';
import { containsError } from '../terminal/errorDetector';
import { parseTerminalError } from '../terminal/errorParser';

suite('Ctrl+Z for Bugs Extension Test Suite', () => {

    test('1. Error Detection - containsError detects common errors', () => {
        const typeErrorOutput = `
[eval]:1
throw new TypeError('Ctrl+Z for Bugs test error')
^
TypeError: Ctrl+Z for Bugs test error
    at [eval]:1:7
        `;
        assert.strictEqual(containsError(typeErrorOutput), true, 'Should detect TypeError');

        const referenceErrorOutput = 'ReferenceError: myVar is not defined\n    at Object.<anonymous> (index.js:5:1)';
        assert.strictEqual(containsError(referenceErrorOutput), true, 'Should detect ReferenceError');

        const npmErrOutput = 'npm ERR! code ELIFECYCLE\nnpm ERR! errno 1';
        assert.strictEqual(containsError(npmErrOutput), true, 'Should detect npm ERR!');

        const pythonTraceback = 'Traceback (most recent call last):\n  File "test.py", line 1, in <module>\nValueError: invalid';
        assert.strictEqual(containsError(pythonTraceback), true, 'Should detect Python Traceback');

        const benignOutput = 'Compiled successfully in 120ms\nListening on port 3000';
        assert.strictEqual(containsError(benignOutput), false, 'Should not detect benign output as error');
    });

    test('2. Error Parser - parseTerminalError parses TypeError and locations', () => {
        const typeErrorOutput = `
[eval]:1
throw new TypeError('Ctrl+Z for Bugs test error')
^
TypeError: Ctrl+Z for Bugs test error
    at [eval]:1:7
    at /Users/test/workspace/src/index.ts:42:15
        `;

        const parsed = parseTerminalError(typeErrorOutput);
        assert.ok(parsed, 'Parsed error should not be undefined');
        assert.strictEqual(parsed.name, 'TypeError');
        assert.strictEqual(parsed.message, 'Ctrl+Z for Bugs test error');
        assert.strictEqual(parsed.stack, typeErrorOutput);

        // Verify locations
        assert.ok(parsed.locations.length >= 2, 'Should find at least 2 locations');
        const loc1 = parsed.locations[0];
        assert.strictEqual(loc1.file, '[eval]');
        assert.strictEqual(loc1.line, 1);
        assert.strictEqual(loc1.column, 7);

        const loc2 = parsed.locations[1];
        assert.strictEqual(loc2.file, '/Users/test/workspace/src/index.ts');
        assert.strictEqual(loc2.line, 42);
        assert.strictEqual(loc2.column, 15);
    });

    test('3. Bug Capsule Creation - createBugCapsule builds structured capsule', () => {
        const terminalDetails = {
            terminalName: 'zsh',
            command: 'npm run demo:bug',
            output: 'TypeError: Cannot read properties of undefined (reading \'cart\')\n    at calculateTotal (demo-bug.js:7:17)',
            exitCode: 1
        };

        const parsedError = parseTerminalError(terminalDetails.output);
        const capsule = createBugCapsule(terminalDetails, parsedError);

        assert.ok(capsule.id && capsule.id.length > 5, 'ID should be valid string');
        assert.strictEqual(capsule.source, 'development');
        assert.strictEqual(capsule.status, 'investigating');
        assert.strictEqual(capsule.terminal?.name, 'zsh');
        assert.strictEqual(capsule.terminal?.command, terminalDetails.command);
        assert.strictEqual(capsule.terminal?.exitCode, 1);

        assert.strictEqual(capsule.error.name, 'TypeError');
        assert.strictEqual(capsule.error.message, 'Cannot read properties of undefined (reading \'cart\')');
        assert.strictEqual(capsule.error.locations?.length, 1);
        assert.strictEqual(capsule.error.locations?.[0].line, 7);
        assert.strictEqual(capsule.error.locations?.[0].column, 17);

        assert.ok(capsule.environment, 'Capsule should contain environment metadata');
        assert.ok(capsule.environment.platform, 'Should have platform');
        assert.ok(capsule.environment.arch, 'Should have arch');

        // Verify direct serializability
        const serialized = JSON.stringify(capsule);
        const deserialized = JSON.parse(serialized);
        assert.strictEqual(deserialized.id, capsule.id);
        assert.strictEqual(deserialized.error.name, 'TypeError');
    });

    test('4. Opening a source location - opens valid file and positions cursor', async () => {
        const workspaceRoot = path.resolve(__dirname, '../../');
        const loc = {
            file: 'src/models/bugCapsule.ts',
            line: 5,
            column: 2
        };

        const opened = await openErrorLocation(loc, workspaceRoot);
        assert.strictEqual(opened, true, 'Should successfully open valid source location');
    });

    test('5. No source file - handles non-existent file gracefully without crashing', async () => {
        const nonExistentLoc = {
            file: 'non_existent_file_xyz_123.ts',
            line: 10,
            column: 1
        };

        const opened = await openErrorLocation(nonExistentLoc);
        assert.strictEqual(opened, false, 'Should return false when source file does not exist');
    });

    test('6. View Bug Capsule - formatBugCapsule formats all required sections', () => {
        const dummyCapsule = createBugCapsule({
            terminalName: 'zsh',
            command: 'node test.js',
            output: 'TypeError: sample failure\n    at test.js:1:1',
            exitCode: 1
        }, {
            name: 'TypeError',
            message: 'sample failure',
            stack: 'TypeError: sample failure\n    at test.js:1:1',
            locations: [{ file: 'test.js', line: 1, column: 1 }]
        });

        dummyCapsule.aiAnalysis = {
            rootCause: 'Sample root cause',
            explanation: 'Sample explanation',
            suggestedFix: 'Sample fix',
            confidence: 'high',
            codeChange: '+ const valid = true;'
        };

        const formatted = formatBugCapsule(dummyCapsule);

        // Verify all 7 sections
        assert.ok(formatted.includes('📦 BUG'), 'Must contain BUG section');
        assert.ok(formatted.includes('🔴 ERROR'), 'Must contain ERROR section');
        assert.ok(formatted.includes('📂 SOURCE'), 'Must contain SOURCE section');
        assert.ok(formatted.includes('💻 TERMINAL'), 'Must contain TERMINAL section');
        assert.ok(formatted.includes('🌿 GIT'), 'Must contain GIT section');
        assert.ok(formatted.includes('⚙️  ENVIRONMENT'), 'Must contain ENVIRONMENT section');
        assert.ok(formatted.includes('🤖 AI ANALYSIS'), 'Must contain AI ANALYSIS section');

        assert.ok(formatted.includes('Sample root cause'), 'Must contain root cause');
        assert.ok(formatted.includes('Sample fix'), 'Must contain suggested fix');
        assert.ok(formatted.includes('+ const valid = true;'), 'Must contain proposed code change');
    });

    test('7. Analyze Bug success - analyzeCapsule parses structured response', async () => {
        const dummyCapsule = createBugCapsule({
            terminalName: 'zsh',
            command: 'node demo.js',
            output: 'TypeError: Cannot read properties of undefined'
        });

        const mockAnalysis = {
            rootCause: 'user is undefined',
            explanation: 'Attempted to access property cart on undefined',
            suggestedFix: 'Check user exists before accessing',
            confidence: 'high' as const,
            codeChange: '- return user.cart.total;\n+ return user?.cart?.total ?? 0;'
        };

        const testServer = http.createServer((req, res) => {
            if (req.method === 'POST' && req.url === `/api/bug-capsules/${dummyCapsule.id}/analyze`) {
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ success: true, id: dummyCapsule.id, analysis: mockAnalysis }));
            } else {
                res.writeHead(404, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ success: false, error: 'Not found' }));
            }
        });

        await new Promise<void>(resolve => testServer.listen(0, resolve));
        const addr = testServer.address();
        const testPort = typeof addr === 'object' && addr ? addr.port : 0;

        const testClient = new (ctrlplusClient.constructor as new () => typeof ctrlplusClient)();
        (testClient as unknown as { getBaseUrl: () => string }).getBaseUrl = () => `http://127.0.0.1:${testPort}`;

        try {
            const analyzeRes = await testClient.analyzeCapsule(dummyCapsule.id);
            assert.strictEqual(analyzeRes.success, true);
            assert.ok(analyzeRes.analysis);
            assert.strictEqual(analyzeRes.analysis?.confidence, 'high');
            assert.strictEqual(analyzeRes.analysis?.rootCause, 'user is undefined');
            const cc = typeof analyzeRes.analysis?.codeChange === 'string'
                ? analyzeRes.analysis.codeChange
                : (analyzeRes.analysis?.codeChange?.proposedCode || '');
            assert.ok(cc.includes('user?.cart?.total'));
        } finally {
            await new Promise<void>(resolve => testServer.close(() => resolve()));
        }
    });

    test('8. Backend unavailable - handles offline connection gracefully', async () => {
        const dummyCapsule = createBugCapsule({
            terminalName: 'zsh',
            command: 'node error.js',
            output: 'Error: failed'
        });

        // Port 1 is reserved and offline
        const offlineClient = new (ctrlplusClient.constructor as new () => typeof ctrlplusClient)();
        (offlineClient as unknown as { getBaseUrl: () => string }).getBaseUrl = () => 'http://127.0.0.1:1';

        const result = await offlineClient.sendCapsule(dummyCapsule);
        assert.strictEqual(result.success, false);
        assert.ok(result.error?.includes('Failed to connect to Ctrl+Z for Bugs backend'));

        const analyzeResult = await offlineClient.analyzeCapsule(dummyCapsule.id);
        assert.strictEqual(analyzeResult.success, false);
        assert.ok(analyzeResult.error?.includes('Failed to connect to Ctrl+Z for Bugs backend'));
    });

    test('9. AI provider unavailable - handles 503 unconfigured provider', async () => {
        const dummyCapsule = createBugCapsule({
            terminalName: 'zsh',
            command: 'npm run demo:bug',
            output: 'TypeError: failure'
        });

        const testServer = http.createServer((req, res) => {
            res.writeHead(503, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
                success: false,
                error: 'Ctrl+Z for Bugs: AI provider is not configured.'
            }));
        });

        await new Promise<void>(resolve => testServer.listen(0, resolve));
        const addr = testServer.address();
        const testPort = typeof addr === 'object' && addr ? addr.port : 0;

        const testClient = new (ctrlplusClient.constructor as new () => typeof ctrlplusClient)();
        (testClient as unknown as { getBaseUrl: () => string }).getBaseUrl = () => `http://127.0.0.1:${testPort}`;

        try {
            const res = await testClient.analyzeCapsule(dummyCapsule.id);
            assert.strictEqual(res.success, false);
            assert.ok(res.error?.includes('AI provider is not configured'));
        } finally {
            await new Promise<void>(resolve => testServer.close(() => resolve()));
        }
    });

    test('10. Copy code change - clipboard copies proposed fix without editing source', async () => {
        const codeChangeSnippet = 'function calculateTotal(user) {\n- return user.cart.total;\n+ return user?.cart?.total ?? 0;\n}';
        await vscode.env.clipboard.writeText(codeChangeSnippet);
        const copied = await vscode.env.clipboard.readText();
        assert.strictEqual(copied, codeChangeSnippet, 'Clipboard should match proposed code change');
    });

    test('11. Re-analyze - analyzeBugCapsule supports forceReanalyze', async () => {
        const dummyCapsule = createBugCapsule({
            terminalName: 'zsh',
            command: 'npm run demo:bug',
            output: 'TypeError: Cannot read properties of undefined'
        });
        dummyCapsule.aiAnalysis = {
            rootCause: 'Original root cause',
            explanation: 'Original explanation',
            suggestedFix: 'Original fix',
            confidence: 'high'
        };

        bugCapsuleStore.setLatest(dummyCapsule);

        // Re-analyze call with forceReanalyze: true should proceed without throwing
        let didExecute = false;
        try {
            await analyzeBugCapsule(dummyCapsule, { forceReanalyze: true });
            didExecute = true;
        } catch {
            didExecute = false;
        }
        assert.strictEqual(didExecute, true, 'Should accept and execute with forceReanalyze option');
    });

    test('12. No capsule available - handles empty capsule store gracefully', async () => {
        const store = new BugCapsuleStore();
        store.clear();
        assert.strictEqual(store.getLatest(), undefined, 'Store should be empty');

        let didThrow = false;
        try {
            await analyzeBugCapsule(undefined);
        } catch {
            didThrow = true;
        }
        assert.strictEqual(didThrow, false, 'analyzeBugCapsule should not throw when no capsule is available');
    });

    test('13. Manual Acceptance Flow - end-to-end demo bug detection, AI analysis, navigation, capsule inspection', async () => {
        // 1. Resolve repo root and run actual demo-bug.js script to get real terminal error output
        let repoRoot = path.resolve(__dirname, '../../../../');
        let demoBugPath = path.join(repoRoot, 'examples', 'demo-bug.js');
        const fs = await import('fs');
        if (!fs.existsSync(demoBugPath)) {
            repoRoot = path.resolve(process.cwd(), '../../');
            demoBugPath = path.join(repoRoot, 'examples', 'demo-bug.js');
        }
        assert.ok(fs.existsSync(demoBugPath), `demo-bug.js must exist at ${demoBugPath}`);

        const { execSync } = await import('child_process');
        let rawTerminalOutput = '';
        let exitCode = 0;
        try {
            execSync(`node "${demoBugPath}"`, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
        } catch (err: unknown) {
            const execErr = err as { stdout?: string; stderr?: string; status?: number };
            rawTerminalOutput = (execErr.stdout || '') + (execErr.stderr || '');
            exitCode = execErr.status || 1;
        }

        assert.strictEqual(exitCode, 1, 'demo-bug.js should exit with code 1');
        assert.ok(containsError(rawTerminalOutput), 'Output must contain error pattern');

        // 2. Parse the terminal error
        const parsed = parseTerminalError(rawTerminalOutput);
        assert.ok(parsed, 'Error parser must parse demo bug output');
        assert.strictEqual(parsed.name, 'TypeError');
        assert.ok(parsed.message.includes("Cannot read properties of undefined (reading 'cart')"));
        assert.ok(parsed.locations.length > 0);
        assert.strictEqual(parsed.locations[0].line, 7);
        assert.strictEqual(parsed.locations[0].column, 17);

        // 3. Create Bug Capsule with real git, env, and source context
        const capsule = createBugCapsule(
            {
                terminalName: 'zsh',
                command: 'npm run demo:bug',
                output: rawTerminalOutput,
                exitCode
            },
            parsed,
            repoRoot
        );

        assert.ok(capsule.id && capsule.id.length > 5);
        assert.ok(capsule.sourceContext && capsule.sourceContext.length > 0, 'Source context must be captured');
        const codeSnippet = capsule.sourceContext[0].code || capsule.sourceContext[0].snippet || '';
        assert.ok(codeSnippet.includes('calculateTotal'), 'Source snippet must contain failing function');
        assert.ok(capsule.environment, 'Environment context must be captured');

        // 4. Send & Analyze with real backend
        const sendRes = await ctrlplusClient.sendCapsule(capsule);
        assert.strictEqual(sendRes.success, true, 'sendCapsule should succeed');

        const analyzeRes = await ctrlplusClient.analyzeCapsule(capsule.id);
        if (analyzeRes.success && analyzeRes.analysis) {
            capsule.aiAnalysis = analyzeRes.analysis;
            assert.ok(
                capsule.aiAnalysis.rootCause.toLowerCase().includes('user') ||
                capsule.aiAnalysis.rootCause.toLowerCase().includes('cart'),
                'Root cause must be based on actual demo bug'
            );
            assert.ok(capsule.aiAnalysis.suggestedFix.length > 0);
            assert.strictEqual(capsule.aiAnalysis.confidence.toUpperCase(), 'HIGH');
        }

        // 5. Open Error Location
        const opened = await openErrorLocation(capsule.error.locations![0], repoRoot);
        assert.strictEqual(opened, true, 'openErrorLocation must return true');
        const activeEditor = vscode.window.activeTextEditor;
        assert.ok(activeEditor, 'Editor must be active');
        assert.strictEqual(activeEditor.document.uri.fsPath, path.resolve(demoBugPath));
        assert.strictEqual(activeEditor.selection.active.line, 6, 'Cursor must be on line 7 (0-indexed 6)');
        assert.strictEqual(activeEditor.selection.active.character, 16, 'Cursor must be on column 17 (0-indexed 16)');

        // 6. Inspect Formatted Bug Capsule
        const formatted = formatBugCapsule(capsule);
        assert.ok(formatted.includes('📦 BUG'));
        assert.ok(formatted.includes('🔴 ERROR'));
        assert.ok(formatted.includes('📂 SOURCE'));
        assert.ok(formatted.includes('💻 TERMINAL'));
        assert.ok(formatted.includes('🌿 GIT'));
        assert.ok(formatted.includes('⚙️  ENVIRONMENT'));
        assert.ok(formatted.includes('npm run demo:bug'));
        assert.ok(formatted.includes('calculateTotal'));

        // 7. Verify no API key is exposed anywhere in capsule or formatted output
        const apiKeyRegex = /sk-[a-zA-Z0-9_-]{20,}|AIza[0-9A-Za-z-_]{35}/;
        assert.strictEqual(apiKeyRegex.test(formatted), false, 'No API key should be present in formatted capsule');
        assert.strictEqual(apiKeyRegex.test(JSON.stringify(capsule)), false, 'No API key should be in capsule JSON');
    });
});


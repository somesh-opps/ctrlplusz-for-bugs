const { test, describe, before, after } = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const fs = require('node:fs');
const http = require('node:http');
const { createApp } = require('../src/app');
const { CapsuleStorage } = require('../src/storage');
const { BugAnalyzer } = require('../src/ai/analyzer');
const { MockAIProvider } = require('../src/ai/provider');

describe('Fusionix AI Analysis Endpoint', () => {
  const testDataDir = path.join(__dirname, 'test-data-ai');
  let server;
  let baseUrl;
  let storage;
  let mockProvider;
  let analyzer;

  const sampleCapsule = {
    id: 'fusionix-test-ai-01',
    timestamp: Date.now(),
    source: 'development',
    terminal: {
      name: 'zsh',
      command: 'node demo-bug.js',
      output: 'TypeError: Cannot read properties of undefined (reading \'length\')\n    at getActiveUsers (demo-bug.js:4:31)',
      exitCode: 1
    },
    error: {
      name: 'TypeError',
      message: 'Cannot read properties of undefined (reading \'length\')',
      stack: 'TypeError: Cannot read properties of undefined (reading \'length\')\n    at getActiveUsers (demo-bug.js:4:31)',
      locations: [{ file: 'demo-bug.js', line: 4, column: 31 }]
    },
    sourceContext: [
      {
        file: 'demo-bug.js',
        line: 4,
        column: 31,
        code: '1: function getActiveUsers() {\n2:   const users = undefined;\n3:   // Bug: Accessing .length\n4:   console.log(users.length);\n5: }'
      }
    ],
    git: {
      branch: 'main',
      dirty: true,
      changedFiles: ['demo-bug.js']
    },
    lifecycle: {
      status: 'detected'
    }
  };

  before(async () => {
    if (fs.existsSync(testDataDir)) {
      fs.rmSync(testDataDir, { recursive: true, force: true });
    }
    storage = new CapsuleStorage(testDataDir);
    storage.saveCapsule(sampleCapsule);

    mockProvider = new MockAIProvider({
      rootCause: "`users` is undefined when accessing `.length`.",
      explanation: "The variable `users` is explicitly initialized to undefined, so accessing property `.length` throws a TypeError at runtime.",
      suggestedFix: "Initialize `users` with an empty array `[]` or add optional chaining `users?.length`.",
      confidence: "high",
      codeChange: "- const users = undefined;\n+ const users = [];"
    });

    analyzer = new BugAnalyzer(mockProvider);
    const { app } = createApp(storage, analyzer);

    server = http.createServer(app);
    await new Promise(resolve => server.listen(0, resolve));
    const port = server.address().port;
    baseUrl = `http://localhost:${port}`;
  });

  after(async () => {
    await new Promise(resolve => server.close(resolve));
    if (fs.existsSync(testDataDir)) {
      fs.rmSync(testDataDir, { recursive: true, force: true });
    }
  });

  test('1. POST /api/bug-capsules/:id/analyze - successfully analyzes and stores result', async () => {
    const res = await fetch(`${baseUrl}/api/bug-capsules/fusionix-test-ai-01/analyze`, {
      method: 'POST'
    });

    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.success, true);
    assert.strictEqual(data.id, 'fusionix-test-ai-01');
    assert.ok(data.analysis);
    assert.strictEqual(data.analysis.confidence, 'high');
    assert.ok(data.analysis.rootCause.includes('users'));
    assert.ok(data.analysis.suggestedFix.includes('array'));
    assert.ok(data.analysis.codeChange.includes('const users = [];'));

    // Verify capsule in memory now has aiAnalysis
    const stored = storage.getCapsuleById('fusionix-test-ai-01');
    assert.ok(stored.aiAnalysis);
    assert.strictEqual(stored.aiAnalysis.confidence, 'high');
  });

  test('2. POST /api/bug-capsules/:id/analyze - returns 404 for missing capsule', async () => {
    const res = await fetch(`${baseUrl}/api/bug-capsules/non-existent-id/analyze`, {
      method: 'POST'
    });

    assert.strictEqual(res.status, 404);
    const data = await res.json();
    assert.strictEqual(data.success, false);
  });

  test('3. POST /api/bug-capsules/:id/analyze - handles AI failure without crashing and preserves capsule', async () => {
    mockProvider.setResponse(new Error('Rate limit exceeded from LLM'));

    const res = await fetch(`${baseUrl}/api/bug-capsules/fusionix-test-ai-01/analyze`, {
      method: 'POST'
    });

    assert.strictEqual(res.status, 502);
    const data = await res.json();
    assert.strictEqual(data.success, false);
    assert.ok(data.error.includes('Rate limit exceeded'));

    // Verify capsule is preserved
    const stored = storage.getCapsuleById('fusionix-test-ai-01');
    assert.ok(stored);
    assert.strictEqual(stored.id, 'fusionix-test-ai-01');
  });

  test('4. AI validation - rejects malformed AI responses', () => {
    assert.throws(() => analyzer.validateAnalysis({}), /missing or invalid "rootCause"/);
    assert.throws(
      () => analyzer.validateAnalysis({ rootCause: 'x', explanation: 'y' }),
      /missing or invalid "suggestedFix"/
    );
  });

  test('5. Persistence - aiAnalysis persists across storage reload', () => {
    const reloaded = new CapsuleStorage(testDataDir);
    const capsule = reloaded.getCapsuleById('fusionix-test-ai-01');
    assert.ok(capsule);
    assert.ok(capsule.aiAnalysis);
    assert.strictEqual(capsule.aiAnalysis.confidence, 'high');
  });

  test('6. POST /api/bug-capsules/:id/analyze - handles unconfigured AI provider with 503', async () => {
    mockProvider.setResponse(
      new Error('Ctrl+Z for Bugs: AI provider is not configured. Set FUSIONIX_AI_API_KEY in your environment or backend/.env')
    );

    const res = await fetch(`${baseUrl}/api/bug-capsules/fusionix-test-ai-01/analyze`, {
      method: 'POST'
    });

    assert.strictEqual(res.status, 503);
    const data = await res.json();
    assert.strictEqual(data.success, false);
    assert.ok(data.error.includes('AI provider is not configured'));
  });

  test('7. Demo bug analysis - provides high confidence fix for calculateTotal', async () => {
    const demoCapsule = {
      id: 'demo-capsule-01',
      timestamp: Date.now(),
      source: 'development',
      terminal: {
        name: 'zsh',
        command: 'npm run demo:bug',
        output: "TypeError: Cannot read properties of undefined (reading 'cart')\n    at calculateTotal (demo-bug.js:7:17)",
        exitCode: 1
      },
      error: {
        name: 'TypeError',
        message: "Cannot read properties of undefined (reading 'cart')",
        stack: "TypeError: Cannot read properties of undefined (reading 'cart')\n    at calculateTotal (demo-bug.js:7:17)",
        locations: [{ file: 'examples/demo-bug.js', line: 7, column: 17 }]
      },
      sourceContext: [
        {
          file: 'examples/demo-bug.js',
          line: 7,
          code: 'function calculateTotal(user) {\n    return user.cart.total;\n}'
        }
      ],
      lifecycle: { status: 'detected' }
    };

    storage.saveCapsule(demoCapsule);
    mockProvider.setResponse(null); // restore default mock provider behavior

    const res = await fetch(`${baseUrl}/api/bug-capsules/demo-capsule-01/analyze`, {
      method: 'POST'
    });

    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.success, true);
    assert.strictEqual(data.analysis.confidence, 'high');
    assert.ok(data.analysis.rootCause.includes('user'));
    assert.ok(data.analysis.suggestedFix.includes('user'));
    assert.ok(data.analysis.codeChange.includes('calculateTotal'));
  });
});
